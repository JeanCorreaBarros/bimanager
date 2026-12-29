"""Voz latina con Chatterbox (Resemble AI, MIT), por partes para caber en 4 GB de tarjeta gráfica.
Entrada (stdin, JSON): modelo, referencia, salida, textos. Escribe 0.wav, 1.wav... No usa internet."""
import gc, hashlib, json, os, sys, time, wave
os.environ.update(HF_HUB_OFFLINE='1', TRANSFORMERS_OFFLINE='1', TQDM_DISABLE='1')
sys.stdin.reconfigure(encoding='utf-8')
import librosa, numpy as np, perth, torch, torch.nn.functional as F
from safetensors import safe_open
from chatterbox.models.s3gen import S3GEN_SR, S3Gen
from chatterbox.models.s3tokenizer import S3_SR, S3_TOKEN_RATE, drop_invalid_tokens
from chatterbox.models.t3 import T3
from chatterbox.models.t3.inference.t3_hf_backend import T3HuggingfaceBackend
from chatterbox.models.t3.modules.cond_enc import T3Cond
from chatterbox.models.t3.modules.t3_config import T3Config
from chatterbox.models.tokenizers import MTLTokenizer
from chatterbox.models.voice_encoder import VoiceEncoder
from chatterbox.mtl_tts import punc_norm

d = json.load(sys.stdin); M = d['modelo']; T0 = time.time(); G = 'cuda' if torch.cuda.is_available() else 'cpu'
def nota(m): print(f'{time.time()-T0:6.1f}s {m} | tarjeta {torch.cuda.max_memory_allocated()/1e6 if G=="cuda" else 0:.0f} MB', file=sys.stderr, flush=True)
def cargar(crear, archivo, tipo=torch.float32):
    """Crea el modelo ya en la tarjeta y copia los pesos uno a uno: casi no usa memoria del equipo."""
    torch.set_default_dtype(tipo)
    try:
        with torch.device(G): m = crear()
    finally: torch.set_default_dtype(torch.float32)
    destino = {**dict(m.named_buffers()), **dict(m.named_parameters())}; puestos = set()
    with safe_open(os.path.join(M, archivo), 'pt') as f, torch.no_grad():
        for k in f.keys():
            if k in destino: destino[k].copy_(f.get_tensor(k)); puestos.add(k)
    faltan = [k for k, _ in m.named_parameters() if k not in puestos]
    if faltan: raise RuntimeError(f'Pesos incompletos en {archivo}: {faltan[:4]}')
    return m.to(G).eval()
def soltar():
    gc.collect()
    if G == 'cuda': torch.cuda.empty_cache()

with torch.inference_mode():
    # 1. A quién imita. Se calcula una sola vez por grabación.
    firma = hashlib.sha256(open(d['referencia'], 'rb').read()).hexdigest()[:16]; guardado = os.path.join(M, f'voz-{firma}.pt')
    if os.path.exists(guardado): v = torch.load(guardado, map_location='cpu', weights_only=True)
    else:
        onda, _ = librosa.load(d['referencia'], sr=S3GEN_SR); onda16 = librosa.resample(onda, orig_sr=S3GEN_SR, target_sr=S3_SR)
        g = cargar(S3Gen, 's3gen.safetensors'); gen = g.embed_ref(onda[:10 * S3GEN_SR], S3GEN_SR, device=G)
        tokens, _ = g.tokenizer.forward([onda16[:6 * S3_SR]], max_len=T3Config.multilingual().speech_cond_prompt_len)
        del g; soltar(); e = cargar(VoiceEncoder, 've.safetensors'); quien = torch.from_numpy(e.embeds_from_wavs([onda16], sample_rate=S3_SR)).mean(axis=0, keepdim=True); del e; soltar()
        v = {'gen': {k: (x.cpu() if torch.is_tensor(x) else x) for k, x in gen.items()}, 'tokens': torch.atleast_2d(tokens).cpu(), 'quien': quien.cpu()}; torch.save(v, guardado)
    nota('voz de referencia lista')
    # 2. Decide cómo se dice cada frase. Cada una continúa a las anteriores, así la entonación no arranca de cero.
    tipo = torch.float16 if G == 'cuda' else torch.float32
    t3 = cargar(lambda: T3(T3Config.multilingual()), 't3.safetensors', tipo); letras = MTLTokenizer(os.path.join(M, 'grapheme_mtl_merged_expanded_v1.json')); nota('modelo de habla cargado')
    textos = [punc_norm(t) for t in d['textos']]; peso = d.get('ritmo', 0.5); FIN = t3.hp.stop_speech_token
    c = T3Cond(speaker_emb=v['quien'].to(G, tipo), cond_prompt_speech_tokens=v['tokens'].to(G), emotion_adv=d.get('emocion', 0.5) * torch.ones(1, 1, 1, device=G, dtype=tipo))
    motor = T3HuggingfaceBackend(config=t3.cfg, llama=t3.tfmr, speech_enc=t3.speech_emb, speech_head=t3.speech_head)
    def incrustar(tokens, desde):
        e = t3.speech_emb(tokens); e = e + torch.cat([t3.speech_pos_emb.get_fixed_embedding(desde + k) for k in range(tokens.shape[1])], dim=1); return torch.cat([e, e])
    def decir(texto, previo, semilla, tope):
        """Sigue hablando después de 'previo' (sonidos ya dichos) hasta completar el texto."""
        torch.manual_seed(semilla)
        t = letras.text_to_tokens(texto, language_id='es').to(G); t = F.pad(F.pad(torch.cat([t, t]), (1, 0), value=t3.hp.start_text_token), (0, 1), value=t3.hp.stop_text_token)
        inicio = t3.hp.start_speech_token * torch.ones_like(t[:, :1]); entrada, _ = t3.prepare_input_embeds(t3_cond=c, text_tokens=t, speech_tokens=inicio, cfg_weight=peso)
        dicho = torch.cat([inicio[:1], previo.to(G).view(1, -1).to(inicio.dtype)], dim=1); r = motor(inputs_embeds=torch.cat([entrada, incrustar(dicho, 0)], dim=1), past_key_values=None, use_cache=True, output_attentions=False, output_hidden_states=True, return_dict=True)
        n = dicho.shape[1]; nuevos = []
        for i in range(tope):
            l = r.logits[:, -1, :].float(); l = l[0] + peso * (l[0] - l[1])
            if nuevos: # evita repetir sonidos, sin castigar los de las frases anteriores
                u = torch.tensor(sorted(set(nuevos)), device=G); l[u] = torch.where(l[u] > 0, l[u] / 1.2, l[u] * 1.2)
            p = torch.softmax(l / d.get('variedad', 0.75), dim=-1); p[p < 0.05 * p.max()] = 0; x = int(torch.multinomial(p, 1))
            if x == FIN: return nuevos
            nuevos.append(x); r = motor(inputs_embeds=incrustar(torch.tensor([[x]], device=G, dtype=inicio.dtype), n + i), past_key_values=r.past_key_values, output_attentions=False, output_hidden_states=True, return_dict=True)
        return None
    dichos = []
    for i, texto in enumerate(textos):
        normal = len(texto) / 15 * S3_TOKEN_RATE; mejor = None # unas 15 letras por segundo
        for intento in range(4):
            atras = [2, 1, 1, 0][intento]; desde = max(0, i - atras); previo = torch.cat([x.view(-1) for x in dichos[desde:i]]) if desde < i else torch.zeros(0, dtype=torch.long)
            s = decir(' '.join(textos[desde:i + 1]), previo, d.get('semilla', 7) + i * 10 + intento, int(normal * 2.2) + 40)
            if s is None: continue
            s = drop_invalid_tokens(torch.tensor(s, dtype=torch.long)); s = s[s < 6561]; raro = abs(np.log(max(len(s), 1) / normal))
            if mejor is None or raro < mejor[0]: mejor = (raro, s, intento)
            if raro < 0.42: break
        if mejor is None or len(mejor[1]) < 8: raise RuntimeError('La voz no supo terminar una frase.')
        dichos.append(mejor[1].cpu()); nota(f'frase {i}: {len(mejor[1]) / S3_TOKEN_RATE:.1f}s, {len(texto) / len(mejor[1]) * S3_TOKEN_RATE:.1f} letras/s, intento {mejor[2]}')
    del t3, motor; soltar()
    # 3. Lo convierte en sonido, todo seguido para que el tono no cambie entre frases. Conserva la marca de agua inaudible de Chatterbox.
    g = cargar(S3Gen, 's3gen.safetensors'); marca = perth.PerthImplicitWatermarker(); paso = S3GEN_SR // S3_TOKEN_RATE; torch.manual_seed(d.get('semilla', 7))
    onda, _ = g.inference(speech_tokens=torch.cat(dichos).to(G), ref_dict=dict(v['gen'])); onda = onda.squeeze(0).float().cpu().numpy(); onda = onda * min(1, 0.89 / max(np.abs(onda).max(), 1e-6)); fuerte = np.abs(onda).max()
    def acortar(x, largo=0.34, queda=0.22):
        """Recorta las pausas largas dentro de una frase."""
        m = S3GEN_SR // 100; e = np.array([np.sqrt(np.mean(x[k * m:(k + 1) * m] ** 2)) for k in range(len(x) // m)]); q = e < fuerte * 0.02; partes = []; ini = k = 0
        while k < len(q):
            f = k
            while f < len(q) and q[f]: f += 1
            if f - k > largo * 100 and k > 0 and f < len(q): mitad = int(queda * 50); partes.append(x[ini * m:(k + mitad) * m]); ini = f - mitad
            k = f + 1
        partes.append(x[ini * m:]); r = partes[0]; z = m // 2; w = np.linspace(0, 1, z)
        for y in partes[1:]: r = np.concatenate([r[:-z], r[-z:] * (1 - w) + y[:z] * w, y[z:]])
        return r
    a = 0
    for i, s in enumerate(dichos):
        x = acortar(onda[a * paso:(a + len(s)) * paso]); a += len(s); x = marca.apply_watermark(x.astype(np.float32), sample_rate=S3GEN_SR)
        with wave.open(os.path.join(d['salida'], f'{i}.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(S3GEN_SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    nota('listo')
