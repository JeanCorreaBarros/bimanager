# Lee y usa los programas del computador con la accesibilidad de Windows (la misma que usan los lectores de pantalla).
# No registra teclas: de un campo solo mira el texto que quedo escrito, y nunca el de una contrasena.
# Habla por lineas JSON: recibe pedidos por la entrada y responde por la salida. origen: el programa que lo abre; si se cierra, esto tambien.
# solo: en las pruebas, el unico navegador que se mira.
param([int]$origen = 0, [int]$solo = 0)
$ErrorActionPreference = 'Stop'; [Console]::OutputEncoding = New-Object Text.UTF8Encoding $false
$codigo = @'
using System; using System.Collections.Generic; using System.Diagnostics; using System.IO; using System.Linq; using System.Runtime.InteropServices; using System.Text; using System.Threading;
using System.Windows.Automation; using System.Web.Script.Serialization;
public static class Pc {
  [StructLayout(LayoutKind.Sequential)] struct P { public int X, Y; }
  [DllImport("user32.dll")] static extern bool GetCursorPos(out P p);
  [DllImport("user32.dll")] static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] static extern short GetAsyncKeyState(int k);
  [DllImport("user32.dll")] static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll")] static extern IntPtr GetAncestor(IntPtr h, uint q);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
  static readonly object salida = new object(); static TextWriter fuera; static JavaScriptSerializer js = new JavaScriptSerializer { MaxJsonLength = 9000000 };
  static HashSet<int> propios = new HashSet<int>(); static volatile bool grabando; static Thread hilo; static string ultimaApp = ""; static List<AutomationElement> refs = new List<AutomationElement>();
  // Consolas, ajustes del sistema y gestores de contrasenas: ni se graban ni se usan.
  static readonly HashSet<string> VETADOS = new HashSet<string>(new[] { "powershell", "powershell_ise", "pwsh", "cmd", "windowsterminal", "wt", "conhost", "openconsole", "regedit", "mmc", "taskmgr", "wscript", "cscript", "mshta", "credentialuibroker", "consent", "lockapp", "logonui", "1password", "bitwarden", "keepass", "keepassxc", "lastpass", "dashlane", "securityhealthsystray", "systemsettings", "control", "msconfig",
    "whatsapp", "whatsapp.root", "telegram", "signal" }); // los chats van por el navegador de la app, con sus propios permisos
  // El menu Inicio y el buscador: solo sirven para abrir algo, y eso ya queda como «Abrir el programa».
  static readonly HashSet<string> PASO = new HashSet<string>(new[] { "startmenuexperiencehost", "searchhost", "searchapp", "shellexperiencehost", "textinputhost" });
  static readonly HashSet<string> WEB = new HashSet<string>(new[] { "chrome", "msedge", "firefox", "brave", "opera" });
  /// Lo que un agente no usa como programa. El navegador de la persona se usa aparte: solo la pagina a la vista, y solo si su sitio esta permitido.
  static bool NoUsa(string app) { return VETADOS.Contains(app) || PASO.Contains(app) || WEB.Contains(app); }
  static void Decir(object o) { lock (salida) { fuera.WriteLine(js.Serialize(o)); fuera.Flush(); } }
  static string Corto(string s, int n) { s = System.Text.RegularExpressions.Regex.Replace(s ?? "", @"\s+", " ").Trim(); return s.Length > n ? s.Substring(0, n) : s; }
  static string App(int pid) { try { using (var p = Process.GetProcessById(pid)) return p.ProcessName.ToLowerInvariant(); } catch { return ""; } }
  static string Ruta(int pid) { try { using (var p = Process.GetProcessById(pid)) return p.MainModule.FileName; } catch { return ""; } }
  static string Nombre(int pid, string app) { try { var d = FileVersionInfo.GetVersionInfo(Ruta(pid)).FileDescription; return string.IsNullOrWhiteSpace(d) ? app : Corto(d, 80); } catch { return app; } }
  static readonly ControlType[] UTILES = { ControlType.Button, ControlType.Hyperlink, ControlType.MenuItem, ControlType.ListItem, ControlType.TabItem, ControlType.TreeItem, ControlType.DataItem, ControlType.CheckBox, ControlType.RadioButton, ControlType.ComboBox, ControlType.Edit, ControlType.Document, ControlType.SplitButton };
  static string Tipo(ControlType c) { if (c == ControlType.Edit || c == ControlType.Document) return "campo"; if (c == ControlType.ComboBox) return "lista"; if (c == ControlType.CheckBox || c == ControlType.RadioButton) return "casilla"; if (c == ControlType.Button || c == ControlType.SplitButton) return "boton"; return "enlace"; }
  static bool Secreto(AutomationElement e) { try { return e.Current.IsPassword; } catch { return true; } } // ante la duda, no se mira
  static string Valor(AutomationElement e) {
    if (Secreto(e)) return null; object p; var doc = e.Current.ControlType == ControlType.Document;
    if (doc && WEB.Contains(App(e.Current.ProcessId))) return null;
    if (e.TryGetCurrentPattern(ValuePattern.Pattern, out p)) { var v = ((ValuePattern)p).Current; if (!doc && v.IsReadOnly) return null; if (!string.IsNullOrEmpty(v.Value) || !doc) return v.Value ?? ""; }
    if (e.TryGetCurrentPattern(TextPattern.Pattern, out p)) return ((TextPattern)p).DocumentRange.GetText(600); return null;
  }
  static AutomationElement Util(AutomationElement e) { var x = e; for (int i = 0; x != null && i < 5; i++) { if (UTILES.Contains(x.Current.ControlType)) return x; x = TreeWalker.ControlViewWalker.GetParent(x); } return e; }
  static string Etiqueta(AutomationElement e) { var n = Corto(e.Current.Name, 120); if (n == "") try { var l = e.Current.LabeledBy; if (l != null) n = Corto(l.Current.Name, 120); } catch { } if (n == "") n = Corto(e.Current.HelpText, 120); return n; }
  static bool Barra(AutomationElement e) { var x = e; for (int i = 0; x != null && i < 12; i++) { var c = x.Current.ClassName; if (c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "TaskListThumbnailWnd") return true; x = TreeWalker.ControlViewWalker.GetParent(x); } return false; }

  // ---------- Grabar ----------
  static AutomationElement foco; static string focoId = "", focoApp = "", focoWeb = "", focoNombre = "", inicial, ultimo; static bool focoSecreto; // se recuerdan por si la ventana se cierra justo despues de escribir
  // Paginas web: de la barra de direcciones solo sale el sitio, y lo buscado si es un buscador. Nunca el resto de la direccion.
  static string web = "", ultimaWeb = ""; static AutomationElement barra; static int barraDe;
  static AutomationElement Arriba(AutomationElement e) { var x = e; for (int i = 0; i < 90; i++) { var p = TreeWalker.ControlViewWalker.GetParent(x); if (p == null || p == AutomationElement.RootElement) return x; x = p; } return null; }
  static bool EnPagina(AutomationElement e) { var x = e; for (int i = 0; x != null && i < 90; i++) { if (x.Current.ControlType == ControlType.Document && x.Current.ClassName != "Chrome_WidgetWin_1") return true; x = TreeWalker.ControlViewWalker.GetParent(x); } return false; }
  static AutomationElement Direccion(AutomationElement v) {
    var fila = new Queue<AutomationElement>(); fila.Enqueue(v); for (int n = 0; fila.Count > 0 && n < 500; n++) { var x = fila.Dequeue(); for (var h = TreeWalker.ControlViewWalker.GetFirstChild(x); h != null; h = TreeWalker.ControlViewWalker.GetNextSibling(h)) { var c = h.Current.ControlType; if (c == ControlType.Edit) { object p; if (h.TryGetCurrentPattern(ValuePattern.Pattern, out p)) return h; } if (c != ControlType.Document && c != ControlType.TabItem) fila.Enqueue(h); } } return null;
  }
  /// Dice en que sitio esta la persona. False: ventana privada, o una pagina que no se reconoce.
  static bool Sitio(AutomationElement e) {
    var v = Arriba(e); if (v == null) return false; if (System.Text.RegularExpressions.Regex.IsMatch(v.Current.Name ?? "", "inc[o\u00f3]gnit|inprivate|navegaci[o\u00f3]n privada|private browsing", System.Text.RegularExpressions.RegexOptions.IgnoreCase)) { Decir(new { aviso = "privada" }); return false; }
    var h = v.Current.NativeWindowHandle; if (barra == null || barraDe != h) { barra = Direccion(v); barraDe = h; try { v.FindFirst(TreeScope.Descendants, new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Document)); } catch { } } if (barra == null) return false; string d; try { if (barra.Current.HasKeyboardFocus) return false; d = ((ValuePattern)barra.GetCurrentPattern(ValuePattern.Pattern)).Current.Value ?? ""; } catch { barra = null; return false; }
    Uri u; if (!Uri.TryCreate(d.Contains("://") ? d : "https://" + d, UriKind.Absolute, out u) || u.Scheme != "https" || !u.Host.Contains(".")) return false; web = u.Host.ToLowerInvariant(); string busca = "";
    if (System.Text.RegularExpressions.Regex.IsMatch(web, @"(^|\.)(google|bing|duckduckgo)\.")) { var m = System.Text.RegularExpressions.Regex.Match(u.Query, @"[?&]q=([^&]+)"); if (m.Success) busca = Uri.UnescapeDataString(m.Groups[1].Value.Replace('+', ' ')); }
    var ahora = web + "|" + busca; if (ahora != ultimaWeb) { ultimaWeb = ahora; Decir(new { paso = new { tipo = "ir", app = "web", web, nombre = "https://" + web + (busca != "" ? u.AbsolutePath : "/"), texto = Corto(busca, 120) } }); } return true;
  }
  /// Devuelve false si ese programa no se graba.
  static bool Entrar(AutomationElement e) {
    var pid = e.Current.ProcessId;
    if (propios.Contains(pid)) return false; var app = App(pid); if (app == "" || PASO.Contains(app)) return false;
    if (WEB.Contains(app)) { if (app != ultimaApp) { ultimaApp = app; ultimaWeb = ""; } return Sitio(e) && EnPagina(e); } web = "";
    if (app != ultimaApp) { ultimaApp = app; if (VETADOS.Contains(app)) Decir(new { aviso = app }); else Decir(new { paso = new { tipo = "programa", app, nombre = Nombre(pid, app), ruta = Ruta(pid) } }); }
    return !VETADOS.Contains(app);
  }
  static void Soltar() {
    try { if (foco != null && !focoSecreto && ultimo != null && ultimo != inicial) Decir(new { paso = new { tipo = "escribir", app = focoApp, web = focoWeb, nombre = focoNombre, texto = Corto(ultimo, 120) } }); } catch { } foco = null; focoId = ""; inicial = ultimo = null;
  }
  static void Foco() {
    var e = AutomationElement.FocusedElement; if (e == null) return; var id = string.Join(".", e.GetRuntimeId());
    if (id == focoId) { if (WEB.Contains(App(e.Current.ProcessId))) Entrar(e); if (foco != null && !focoSecreto) ultimo = Valor(e) ?? ultimo; return; }
    Soltar(); focoId = id; if (!Entrar(e)) return; var c = e.Current.ControlType; if (c != ControlType.Edit && c != ControlType.Document && c != ControlType.ComboBox) return;
    focoSecreto = Secreto(e); focoApp = App(e.Current.ProcessId); focoWeb = web; focoNombre = Etiqueta(e); foco = e; if (focoSecreto) Decir(new { paso = new { tipo = "escribir", app = App(e.Current.ProcessId), web, nombre = Etiqueta(e), texto = "", secreto = true } }); else inicial = ultimo = Valor(e);
  }
  static void Clic(AutomationElement e, bool doble) {
    if (e == null) return; e = Util(e); var pid = e.Current.ProcessId; if (propios.Contains(pid)) return;
    if (focoId != "") { try { if (foco != null && !focoSecreto) ultimo = Valor(foco) ?? ultimo; } catch { } if (string.Join(".", e.GetRuntimeId()) != focoId) Soltar(); }
    if (App(pid) == "explorer" && Barra(e)) return; if (!Entrar(e)) return; var t = Tipo(e.Current.ControlType); if (t == "campo" || !UTILES.Contains(e.Current.ControlType)) return; // de un campo importa lo que se escribe
    Decir(new { paso = new { tipo = "pulsar", app = App(pid), web, nombre = Etiqueta(e), doble } });
  }
  static void Grabar() {
    bool antes = true; long cuando = 0, mira = 0; P ant = new P(); var r = Stopwatch.StartNew();
    while (grabando) {
      try {
        bool abajo = (GetAsyncKeyState(1) & 0x8000) != 0; // solo el boton izquierdo del raton
        if (abajo && !antes) { P p; GetCursorPos(out p); bool doble = r.ElapsedMilliseconds - cuando < 450 && Math.Abs(p.X - ant.X) < 6 && Math.Abs(p.Y - ant.Y) < 6; cuando = r.ElapsedMilliseconds; ant = p; Clic(AutomationElement.FromPoint(new System.Windows.Point(p.X, p.Y)), doble); }
        antes = abajo; if (r.ElapsedMilliseconds - mira > 300) { mira = r.ElapsedMilliseconds; Foco(); }
      } catch { } // el elemento desaparecio al pulsarlo
      Thread.Sleep(12);
    }
    Soltar();
  }

  // ---------- Usar ----------
  static int solo; static HashSet<string> sitios = new HashSet<string>(); static bool enSitio; // enSitio: la ultima pagina leida era de un sitio permitido
  [DllImport("user32.dll")] static extern IntPtr WindowFromPoint(P p);
  static bool EsWeb(int pid) { return (solo == 0 || pid == solo || pid == deDialogo) && WEB.Contains(App(pid)); }
  /// Los subdominios entran con su sitio, menos en Google: alli Gmail, Drive y el buscador se permiten uno por uno.
  static bool Permitido(string h) { if (h.StartsWith("www.")) h = h.Substring(4); return sitios.Any(s => h == s || (s != "google.com" && !s.EndsWith(".google.com") && h.EndsWith("." + s))); }
  static bool Dialogo(AutomationElement w) { return w.Current.ClassName == "#32770"; }
  static int deDialogo = -1; // la ventana de elegir archivo es de otro proceso del mismo navegador, y cuelga de su ventana
  static bool EnDialogo(AutomationElement e) { var x = e; for (int i = 0; x != null && i < 40; i++) { if (x.Current.ControlType == ControlType.Document) return false; if (Dialogo(x)) return true; x = TreeWalker.ControlViewWalker.GetParent(x); } return false; }
  /// El sitio que muestra una ventana del navegador, sin anotar nada. Vacio: privada, o no se sabe.
  static string DondeEsta(AutomationElement v) {
    if (System.Text.RegularExpressions.Regex.IsMatch(v.Current.Name ?? "", "inc[o\u00f3]gnit|inprivate|navegaci[o\u00f3]n privada|private browsing", System.Text.RegularExpressions.RegexOptions.IgnoreCase)) return "";
    var b = Direccion(v); if (b == null) return ""; var d = ((ValuePattern)b.GetCurrentPattern(ValuePattern.Pattern)).Current.Value ?? ""; Uri u; return Uri.TryCreate(d.Contains("://") ? d : "https://" + d, UriKind.Absolute, out u) && u.Scheme == "https" ? u.Host.ToLowerInvariant() : "";
  }
  static AutomationElement Pagina(AutomationElement v) { foreach (AutomationElement x in v.FindAll(TreeScope.Descendants, new AndCondition(new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Document), new PropertyCondition(AutomationElement.IsOffscreenProperty, false)))) if (x.Current.ClassName != "Chrome_WidgetWin_1") return x; return null; }
  /// Antes de cada accion se mira otra vez: la persona pudo cambiar de pestana. Vacio si se puede.
  static string Freno(AutomationElement e) {
    var pid = e.Current.ProcessId; if (!WEB.Contains(App(pid))) return ""; if (!EsWeb(pid)) return "Ese navegador no se puede usar."; var v = Arriba(e); if (v == null) return "La pagina se cerro.";
    if (EnDialogo(e)) return enSitio ? "" : "Esa ventana no es de un sitio permitido."; return !EnPagina(e) ? "Solo se usa la pagina, no el navegador." : Permitido(DondeEsta(v)) ? "" : "La pagina cambio a un sitio no permitido.";
  }
  static bool Usable(HashSet<string> apps, int pid) { return apps.Contains(App(pid)) || (sitios.Count > 0 && EsWeb(pid)); }
  static void Frente(IntPtr h) { if (IsIconic(h)) ShowWindow(h, 9); SetForegroundWindow(h); Thread.Sleep(150); if (GetAncestor(GetForegroundWindow(), 2) != h) { ShowWindow(h, 6); ShowWindow(h, 9); SetForegroundWindow(h); } }
  /// Abre una direccion en el navegador de siempre de la persona, con sus sesiones.
  static string Ir(string url) {
    Uri u; if (!Uri.TryCreate(url, UriKind.Absolute, out u) || u.Scheme != "https" || !Permitido(u.Host.ToLowerInvariant())) return "Ese sitio no esta permitido."; Process.Start(new ProcessStartInfo(u.AbsoluteUri) { UseShellExecute = true });
    for (int i = 0; i < 24; i++) { Thread.Sleep(500); foreach (AutomationElement w in AutomationElement.RootElement.FindAll(TreeScope.Children, Condition.TrueCondition)) try { if (EsWeb(w.Current.ProcessId) && !Dialogo(w) && Direccion(w) != null && Permitido(DondeEsta(w))) { Frente(new IntPtr(w.Current.NativeWindowHandle)); return "hecho"; } } catch { } } return "La pagina no abrio en ese sitio.";
  }
  /// Lo que rodea a un boton: destinatarios y adjuntos, para que la persona sepa que autoriza.
  static List<string> Contexto(int n) {
    var l = new List<string>(); if (n < 1 || n > refs.Count) return l; var x = refs[n - 1]; var campo = new OrCondition(new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit), new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.ComboBox));
    for (int i = 0; i < 25; i++) { var p = TreeWalker.ControlViewWalker.GetParent(x); if (p == null || p.Current.ControlType == ControlType.Document && p.Current.ClassName != "" && i > 0 && l.Count > 0 || p.Current.ControlType == ControlType.Window) break; x = p; if (x.FindAll(TreeScope.Descendants, campo).Count > 1) break; }
    foreach (AutomationElement e in x.FindAll(TreeScope.Descendants, Condition.TrueCondition)) { if (l.Count >= 8) break; try { var s = Corto(e.Current.Name, 140); if (s != "" && !l.Contains(s) && System.Text.RegularExpressions.Regex.IsMatch(s, @"[^\s@]+@[^\s@]+\.[a-z]{2,}|\.(pdf|docx?|xlsx?|pptx?|zip|rar|png|jpe?g|webp|csv|txt|mp4)\b|^(archivo )?adjunto\b", System.Text.RegularExpressions.RegexOptions.IgnoreCase)) l.Add(s); } catch { } } return l;
  }
  static AutomationElement Ventana(HashSet<string> apps) {
    uint pid; var h = GetAncestor(GetForegroundWindow(), 2); GetWindowThreadProcessId(h, out pid); if (h != IntPtr.Zero && Usable(apps, (int)pid)) return AutomationElement.FromHandle(h);
    foreach (AutomationElement w in AutomationElement.RootElement.FindAll(TreeScope.Children, Condition.TrueCondition)) try { if (Usable(apps, w.Current.ProcessId) && w.Current.Name != "" && w.Current.ClassName != "Progman" && w.Current.ClassName != "Shell_TrayWnd") return w; } catch { } return null;
  }
  /// En una pagina muy llena, los cuadros que se abren encima van al final: se mira el principio y el final.
  static IEnumerable<AutomationElement> Repartir(AutomationElementCollection c, bool web) { var l = c.Cast<AutomationElement>().ToList(); if (!web) return l; var u = l.Where(x => x.Cached.ControlType != ControlType.Text && (x.Cached.Name ?? "").Trim() != "" || x.Cached.ControlType == ControlType.Edit).ToList(); if (u.Count <= 240) return l; var quedan = new HashSet<AutomationElement>(u.Take(120).Concat(u.Skip(u.Count - 120))); return l.Where(x => x.Cached.ControlType == ControlType.Text || quedan.Contains(x)); }
  static bool EnLista(AutomationElement e) { var x = e; for (int i = 0; x != null && i < 4; i++) { var k = x.Current.ControlType; if (k == ControlType.ListItem || k == ControlType.DataItem || k == ControlType.List || k == ControlType.TreeItem) return true; x = TreeWalker.ControlViewWalker.GetParent(x); } return false; }
  static object Leer(HashSet<string> apps) {
    refs.Clear(); var w = Ventana(apps); if (w == null) return new { app = "", ventana = "", texto = "", elementos = new object[0] }; int pid = w.Current.ProcessId; bool web = WEB.Contains(App(pid));
    if (web && !Dialogo(w) && !w.Current.IsEnabled) { var m = w.FindFirst(TreeScope.Descendants, new PropertyCondition(AutomationElement.ClassNameProperty, "#32770")); if (m != null) { w = m; deDialogo = m.Current.ProcessId; } } bool dialogo = web && Dialogo(w); string sitio = null; var l = new List<object>();
    if (dialogo) { if (!enSitio) return new { app = App(pid), ventana = "", sitio = "", bloqueado = true, texto = "", elementos = new object[0] }; }
    else if (web) { sitio = DondeEsta(w); enSitio = Permitido(sitio); if (!enSitio) return new { app = App(pid), ventana = "", sitio, bloqueado = true, texto = "", elementos = new object[0] }; } var t = new StringBuilder(); var reloj = Stopwatch.StartNew();
    var c = new CacheRequest(); c.Add(AutomationElement.NameProperty); c.Add(AutomationElement.ControlTypeProperty); c.Add(AutomationElement.IsPasswordProperty); c.Add(AutomationElement.IsEnabledProperty); c.AutomationElementMode = AutomationElementMode.Full;
    var tipos = new OrCondition(UTILES.Concat(new[] { ControlType.Text }).Select(x => (Condition)new PropertyCondition(AutomationElement.ControlTypeProperty, x)).ToArray());
    var donde = new List<AutomationElement>(); if (web && !dialogo) { AutomationElement d = null; for (int i = 0; i < 12 && (d = Pagina(w)) == null; i++) Thread.Sleep(400); if (d != null) { if (d.FindFirst(TreeScope.Children, Condition.TrueCondition) == null) Thread.Sleep(1200); donde.Add(d); } } else { foreach (AutomationElement m in AutomationElement.RootElement.FindAll(TreeScope.Children, new PropertyCondition(AutomationElement.ProcessIdProperty, pid))) try { if (m.Current.ControlType == ControlType.Menu || m.Current.ClassName == "#32768") donde.Add(m); } catch { } donde.Add(w); }
    using (c.Activate()) foreach (var d in donde) foreach (AutomationElement e in Repartir(d.FindAll(TreeScope.Descendants, new AndCondition(tipos, new PropertyCondition(AutomationElement.IsOffscreenProperty, false))), web)) {
      if (refs.Count >= 250 || reloj.ElapsedMilliseconds > 12000) break;
      try { var k = e.Cached.ControlType;
        if (dialogo) { object q; if (k != ControlType.Button && k != ControlType.SplitButton && k != ControlType.Edit) continue; if (k == ControlType.Edit && (!e.TryGetCurrentPattern(ValuePattern.Pattern, out q) || ((ValuePattern)q).Current.IsReadOnly || EnLista(e))) continue; } // los nombres de los archivos de la persona no se leen
        if (k == ControlType.Text) { if (t.Length < 4000) t.Append(Corto(e.Cached.Name, 200)).Append('\n'); continue; } if (!e.Cached.IsEnabled) continue; var tipo = Tipo(k); var n = Corto(e.Cached.Name, 120); if (n == "" && tipo != "campo" && tipo != "lista") continue; var s = e.Cached.IsPassword; refs.Add(e); l.Add(new { @ref = refs.Count, tipo, nombre = n, secreto = s, valor = !s && (tipo == "campo" || tipo == "lista") ? Corto(Valor(e), 300) : null }); } catch { }
    }
    return new { app = App(pid), ventana = Corto(w.Current.Name, 200), sitio, dialogo, bloqueado = false, texto = t.ToString(), elementos = l };
  }
  static bool Con(Action a) { Exception mal = null; var h = new Thread(() => { try { a(); } catch (Exception e) { mal = e; } }); h.IsBackground = true; h.Start(); if (!h.Join(3000)) return true; return mal == null; } // un boton que abre una ventana no responde hasta que se cierra
  static readonly Dictionary<string, string> TECLAS = new Dictionary<string, string> { { "enter", "{ENTER}" }, { "tab", "{TAB}" }, { "escape", "{ESC}" }, { "ctrl+s", "^s" }, { "ctrl+c", "^c" }, { "ctrl+v", "^v" }, { "ctrl+a", "^a" }, { "ctrl+n", "^n" }, { "ctrl+f", "^f" } };
  static void Ratonazo(AutomationElement e, bool doble) { System.Windows.Point p; if (!e.TryGetClickablePoint(out p)) { var r = e.Current.BoundingRectangle; if (r.IsEmpty) throw new Exception("No se puede pulsar."); p = new System.Windows.Point(r.X + r.Width / 2, r.Y + r.Height / 2); } uint de; GetWindowThreadProcessId(WindowFromPoint(new P { X = (int)p.X, Y = (int)p.Y }), out de); if (App((int)de) != App(e.Current.ProcessId)) throw new Exception("Otra ventana tapa ese boton."); SetCursorPos((int)p.X, (int)p.Y); for (int i = 0; i < (doble ? 2 : 1); i++) { mouse_event(2, 0, 0, 0, UIntPtr.Zero); mouse_event(4, 0, 0, 0, UIntPtr.Zero); Thread.Sleep(60); } }
  static string Hacer(HashSet<string> apps, string que, int n, string texto) {
    if (que == "tecla") { uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); if (!Usable(apps, (int)pid)) return "Otro programa quedo al frente."; var f = AutomationElement.FocusedElement; if (f != null) { var no = Freno(f); if (no != "") return no; } string k; if (!TECLAS.TryGetValue((texto ?? "").ToLowerInvariant(), out k)) return "Esa tecla no se puede usar."; System.Windows.Forms.SendKeys.SendWait(k); return "hecho"; }
    if (n < 1 || n > refs.Count) return "Ese elemento no existe."; var e = refs[n - 1]; object p; if (!Usable(apps, e.Current.ProcessId)) return "Ese programa no es parte del proceso."; var freno = Freno(e); if (freno != "") return freno; bool web = WEB.Contains(App(e.Current.ProcessId));
    if (que == "escribir" || que == "elegir") {
      if (Secreto(e)) return "Ese dato lo escribe la persona."; if (e.TryGetCurrentPattern(ValuePattern.Pattern, out p) && !((ValuePattern)p).Current.IsReadOnly) { if (Con(() => ((ValuePattern)p).SetValue(texto))) { if (!web) return "hecho"; Thread.Sleep(250); if (Corto(Valor(e), 80) == Corto(texto, 80)) return "hecho"; } }
      e.SetFocus(); Thread.Sleep(150); uint pid; GetWindowThreadProcessId(GetForegroundWindow(), out pid); if (!Usable(apps, (int)pid)) return "Otro programa quedo al frente."; if (web) { if (!e.Current.HasKeyboardFocus) return "No se pudo escribir ahi."; System.Windows.Forms.SendKeys.SendWait("^a"); }
      System.Windows.Forms.SendKeys.SendWait(System.Text.RegularExpressions.Regex.Replace(texto ?? "", @"[+^%~(){}\[\]]", "{$0}").Replace("\r", "").Replace("\n", "{ENTER}")); return "hecho";
    }
    if (que == "abrir") { Ratonazo(e, true); return "hecho"; }
    // El navegador solo abre la ventana de elegir archivo con un clic de verdad.
    if (web && !EnDialogo(e) && System.Text.RegularExpressions.Regex.IsMatch(Etiqueta(e), @"\b(adjunt|attach|subir|upload|examinar|browse|(elegir|seleccionar|choose|select) (un )?(archivo|file))", System.Text.RegularExpressions.RegexOptions.IgnoreCase)) { Frente(new IntPtr(Arriba(e).Current.NativeWindowHandle)); object q; if (e.TryGetCurrentPattern(ScrollItemPattern.Pattern, out q)) try { ((ScrollItemPattern)q).ScrollIntoView(); Thread.Sleep(200); } catch { } Ratonazo(e, false); return "hecho"; }
    if (e.TryGetCurrentPattern(InvokePattern.Pattern, out p) && Con(() => ((InvokePattern)p).Invoke())) return "hecho"; if (e.TryGetCurrentPattern(TogglePattern.Pattern, out p) && Con(() => ((TogglePattern)p).Toggle())) return "hecho";
    if (e.TryGetCurrentPattern(ExpandCollapsePattern.Pattern, out p) && Con(() => ((ExpandCollapsePattern)p).Expand())) return "hecho"; if (e.TryGetCurrentPattern(SelectionItemPattern.Pattern, out p) && Con(() => ((SelectionItemPattern)p).Select())) return "hecho"; Ratonazo(e, false); return "hecho";
  }
  static string Programa(string app, string ruta) {
    if (NoUsa(app)) return "Ese programa no se puede usar.";
    foreach (var p in Process.GetProcessesByName(app)) if (p.MainWindowHandle != IntPtr.Zero) { if (IsIconic(p.MainWindowHandle)) ShowWindow(p.MainWindowHandle, 9); SetForegroundWindow(p.MainWindowHandle); return "hecho"; }
    if (string.IsNullOrEmpty(ruta) || !File.Exists(ruta) || !string.Equals(Path.GetFileNameWithoutExtension(ruta), app, StringComparison.OrdinalIgnoreCase)) return "falta"; try { Process.Start(ruta); return "hecho"; } catch { return "falta"; }
  }
  public static void Correr(int origen, int uno) { solo = uno;
    try { SetProcessDPIAware(); } catch { } fuera = new StreamWriter(Console.OpenStandardOutput(), new UTF8Encoding(false)); var entra = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false)); string l;
    if (origen > 0) { propios.Add(origen); var g = new Thread(() => { try { Process.GetProcessById(origen).WaitForExit(); } catch { } Environment.Exit(0); }); g.IsBackground = true; g.Start(); } Decir(new { listo = true });
    while ((l = entra.ReadLine()) != null) {
      Dictionary<string, object> d; try { d = js.Deserialize<Dictionary<string, object>>(l); } catch { continue; } object id; d.TryGetValue("id", out id); Func<string, string> s = k => { object v; return d.TryGetValue(k, out v) && v != null ? v.ToString() : ""; };
      try {
        object r = null; var apps = new HashSet<string>(d.ContainsKey("apps") ? ((System.Collections.IEnumerable)d["apps"]).Cast<object>().Select(x => x.ToString()).Where(x => !NoUsa(x)) : new string[0]);
        if (d.ContainsKey("sitios")) sitios = new HashSet<string>(((System.Collections.IEnumerable)d["sitios"]).Cast<object>().Select(x => x.ToString()));
        switch (s("que")) {
          case "grabar": if (s("si") == "True") { if (!grabando) { ultimaApp = ultimaWeb = ""; barra = null; grabando = true; hilo = new Thread(Grabar); hilo.IsBackground = true; hilo.Start(); } } else if (grabando) { grabando = false; hilo.Join(4000); } break;
          case "leer": r = Leer(apps); break; case "ir": r = Ir(s("texto")); break; case "contexto": r = Contexto(int.Parse(s("ref"))); break; case "hacer": r = Hacer(apps, s("accion"), int.Parse(s("ref") == "" ? "0" : s("ref")), s("texto")); break; case "programa": r = Programa(s("app"), s("ruta")); break;
          case "simular": if (s("ref") != "") { Clic(refs[int.Parse(s("ref")) - 1], false); break; } foreach (AutomationElement w in AutomationElement.RootElement.FindAll(TreeScope.Children, Condition.TrueCondition)) if ((w.Current.Name ?? "").StartsWith(s("ventana"))) { var q = w.FindFirst(TreeScope.Descendants, new PropertyCondition(AutomationElement.NameProperty, s("nombre"))); if (q != null) Clic(q, false); r = q != null; break; } break; // para las pruebas: el clic se anota sin mover el raton
        }
        Decir(new { id, r });
      } catch (Exception e) { Decir(new { id, error = Corto(e.Message, 200) }); }
    }
  }
}
'@
Add-Type -TypeDefinition $codigo -ReferencedAssemblies UIAutomationClient, UIAutomationTypes, WindowsBase, System.Web.Extensions, System.Windows.Forms, System.Core
[Pc]::Correr($origen, $solo)
