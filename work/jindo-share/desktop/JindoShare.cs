// 모두의 진도표 — Windows 전용 프로그램 (배포용)
// 웹 앱(https://ereverse01.github.io/work/jindo-share/)을 창에 띄우고, 창을 닫아도 알림 영역에 남아 단축키로 바로 나오게 합니다.
// 화면과 기능은 웹 앱 그대로라서, 웹을 고치면 프로그램에도 자동으로 반영됩니다.
// 빌드: build.cmd (Windows에 들어 있는 C# 컴파일러 + WebView2)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("모두의 진도표")]
[assembly: AssemblyProduct("모두의 진도표")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program
{
    public const string Title = "모두의 진도표";
    public const string AppUrl = "https://ereverse01.github.io/work/jindo-share/";
    public static readonly int ShowMsg = Native.RegisterWindowMessage("JINDOSHARE_DESKTOP_SHOW");

    [STAThread]
    static void Main()
    {
        try { Native.SetProcessDpiAwarenessContext((IntPtr)(-4)); } catch { }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        // 압축을 풀지 않고 실행하면 옆에 있어야 할 파일이 없음
        foreach (var f in new[] { "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll" })
            if (!File.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, f)))
            {
                MessageBox.Show("압축을 먼저 풀어 주세요.\n\n받은 JindoShare.zip을 오른쪽 클릭 → [압축 풀기]를 한 뒤,\n풀린 폴더 안의 JindoShare.exe를 실행하면 돼요.", Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
        bool first;
        using (var mutex = new Mutex(true, "JindoShareDesktop_SingleInstance", out first))
        {
            if (!first) { Native.PostMessage((IntPtr)0xffff, ShowMsg, IntPtr.Zero, IntPtr.Zero); return; }
            Application.ThreadException += (s, e) => LogError(e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => LogError(e.ExceptionObject as Exception);
            Run();
        }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run() { Application.Run(new TrayApp()); }

    // 문제가 생기면 %LOCALAPPDATA%\JindoShare\error.log 에 기록
    public static void LogError(Exception ex)
    {
        try
        {
            Directory.CreateDirectory(Cfg.Dir);
            File.AppendAllText(Path.Combine(Cfg.Dir, "error.log"), DateTime.Now.ToString("s") + " " + ex + Environment.NewLine);
        }
        catch { }
    }
}

// 알림 영역 아이콘 + 단축키. "끝내기"를 누르기 전까지 계속 켜져 있음
class TrayApp : ApplicationContext
{
    static readonly Keys[] Choices = { Keys.J, Keys.H, Keys.N, Keys.U, Keys.Y, Keys.None };
    readonly NotifyIcon tray;
    readonly HotkeyWindow keys;
    readonly JindoForm form;
    bool quitting;

    public TrayApp()
    {
        Icon ico = SystemIcons.Application;
        try { ico = new Icon(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app.ico")); } catch { }
        form = new JindoForm(ico);
        keys = new HotkeyWindow(Toggle, form.BringUp);

        var menu = new ContextMenuStrip();
        menu.Items.Add("열기", null, delegate { form.BringUp(); });
        var auto = new ToolStripMenuItem("컴퓨터 켤 때 자동 실행");
        auto.Click += delegate { AutoStart.Set(!AutoStart.On); };
        menu.Items.Add(auto);
        var hot = new ToolStripMenuItem("단축키");
        foreach (var c in Choices)
        {
            Keys k = c;
            hot.DropDownItems.Add(new ToolStripMenuItem(Label(k), null, delegate { ChangeKey(k); }) { Tag = k });
        }
        menu.Items.Add(hot);
        menu.Items.Add("바탕 화면에 아이콘 만들기", null, delegate { Shortcut.Create(true); });
        menu.Items.Add("사용 안내", null, delegate { JindoForm.OpenExternal(Program.AppUrl + "pc.html"); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("끝내기", null, delegate { quitting = true; form.Close(); });
        menu.Opening += delegate
        {
            auto.Checked = AutoStart.On;
            foreach (ToolStripMenuItem i in hot.DropDownItems) i.Checked = (Keys)i.Tag == HotkeyWindow.Saved;
        };
        tray = new NotifyIcon { Icon = ico, Text = Program.Title, ContextMenuStrip = menu, Visible = true };
        tray.MouseClick += (o, e) => { if (e.Button == MouseButtons.Left) form.BringUp(); };

        form.FormClosing += (o, e) =>
        {
            form.SaveBounds();
            if (quitting || e.CloseReason != CloseReason.UserClosing) return;
            // X 를 눌러도 끄지 않고 숨김
            e.Cancel = true; form.Hide();
            if (Cfg.Get("hint") == "1") return;
            Cfg.Set("hint", "1");
            Balloon("시계 옆에 계속 켜져 있어요. 아이콘을 누르면 다시 열려요.");
        };
        form.FormClosed += delegate { keys.Dispose(); tray.Visible = false; tray.Dispose(); ExitThread(); };
        form.Show();
        ShowKey();
        AutoStart.Refresh();
        if (!keys.Register(HotkeyWindow.Saved))
            Balloon(Label(HotkeyWindow.Saved) + " 단축키를 다른 프로그램이나 바로 가기가 쓰고 있어요. 이 아이콘을 오른쪽 클릭 → [단축키]에서 다른 키를 골라 주세요.");
        FirstRun();
    }

    static string Label(Keys k) { return k == Keys.None ? "쓰지 않음" : "Ctrl+Alt+" + k; }
    void ShowKey() { tray.Text = Program.Title + (HotkeyWindow.Saved == Keys.None ? "" : " (" + Label(HotkeyWindow.Saved) + ")"); }
    void Balloon(string text) { tray.ShowBalloonTip(6000, Program.Title, text, ToolTipIcon.Info); }

    void ChangeKey(Keys k)
    {
        if (!keys.Register(k))
        {
            keys.Register(HotkeyWindow.Saved);
            MessageBox.Show(Label(k) + "는 다른 프로그램이나 바로 가기가 이미 쓰고 있어요.\n다른 키를 골라 주세요.", Program.Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
            return;
        }
        Cfg.Set("key", k.ToString());
        ShowKey();
    }

    // 단축키: 앞에 있으면 숨기고, 아니면 꺼냄
    void Toggle()
    {
        if (form.Visible && Native.GetForegroundWindow() == form.Handle) { form.SaveBounds(); form.Hide(); }
        else form.BringUp();
    }

    // 처음 한 번만 물어봄
    void FirstRun()
    {
        if (Cfg.Get("asked") == "1") return;
        var t = new System.Windows.Forms.Timer { Interval = 1500 };
        t.Tick += delegate
        {
            t.Stop(); t.Dispose();
            Cfg.Set("asked", "1");
            var r = MessageBox.Show(form, "컴퓨터를 켤 때 진도표를 자동으로 켜고,\n바탕 화면에 아이콘을 만들까요?\n\n나중에 시계 옆 진도표 아이콘을 오른쪽 클릭해 바꿀 수 있어요.",
                Program.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (r == DialogResult.Yes) { AutoStart.Set(true); Shortcut.Create(false); }
        };
        t.Start();
    }
}

// 로그인할 때 자동 실행 (내 계정의 Run 항목만 씀, 관리자 권한 불필요)
static class AutoStart
{
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", Name = "JindoShare";
    public static bool On
    {
        get
        {
            try { using (var k = Microsoft.Win32.Registry.CurrentUser.OpenSubKey(RunKey)) return k != null && k.GetValue(Name) != null; }
            catch { return false; }
        }
    }
    public static void Set(bool on)
    {
        try
        {
            using (var k = Microsoft.Win32.Registry.CurrentUser.CreateSubKey(RunKey))
            {
                if (on) k.SetValue(Name, "\"" + Application.ExecutablePath + "\""); else k.DeleteValue(Name, false);
            }
        }
        catch (Exception e) { MessageBox.Show("자동 실행 설정을 바꾸지 못했어요.\n" + e.Message, Program.Title); }
    }
    // 폴더를 옮겼으면 새 위치로 고쳐 적음
    public static void Refresh() { if (On) Set(true); }
}

static class Shortcut
{
    // Edge로 설치한 "모두의 진도표" 아이콘을 덮어쓰지 않게 이름을 다르게 함
    public static void Create(bool tell)
    {
        try
        {
            string path = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "모두의 진도표 PC.lnk");
            Type t = Type.GetTypeFromProgID("WScript.Shell");
            object sh = Activator.CreateInstance(t);
            object l = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { path });
            Type lt = l.GetType();
            lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, l, new object[] { Application.ExecutablePath });
            lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, l, new object[] { AppDomain.CurrentDomain.BaseDirectory });
            lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, l, null);
            if (tell) MessageBox.Show("바탕 화면에 [모두의 진도표 PC] 아이콘을 만들었어요.", Program.Title);
        }
        catch (Exception e) { Program.LogError(e); MessageBox.Show("바탕 화면 아이콘을 만들지 못했어요.\nJindoShare.exe를 오른쪽 클릭해 직접 만들어 주세요.", Program.Title); }
    }
}

// 숨은 창이 단축키를 받음
class HotkeyWindow : NativeWindow, IDisposable
{
    readonly Action toggle, show;
    public HotkeyWindow(Action toggle, Action show)
    {
        this.toggle = toggle; this.show = show;
        CreateHandle(new CreateParams { Caption = "JindoShareHotkey" });
    }
    public static Keys Saved
    {
        get { Keys k; return Enum.TryParse(Cfg.Get("key"), out k) ? k : Keys.J; }
    }
    public bool Register(Keys k)
    {
        Native.UnregisterHotKey(Handle, 1);
        return k == Keys.None || Native.RegisterHotKey(Handle, 1, 0x4003, (int)k); // Ctrl+Alt, 누르고 있어도 한 번만
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312) { toggle(); return; }
        if (m.Msg == Program.ShowMsg && Program.ShowMsg != 0) { show(); return; }
        base.WndProc(ref m);
    }
    public void Dispose()
    {
        if (Handle == IntPtr.Zero) return;
        Native.UnregisterHotKey(Handle, 1); DestroyHandle();
    }
}

class JindoForm : Form
{
    WebView2 web;
    bool ready, recovering, wasMax, full;
    DateTime navAt;
    int tries;
    FormWindowState beforeFull;
    readonly System.Windows.Forms.Timer watch = new System.Windows.Forms.Timer { Interval = 4000 };

    public JindoForm(Icon ico)
    {
        Text = Program.Title; Icon = ico; BackColor = Color.White;
        MinimumSize = new Size(Dpi.Scale(360), Dpi.Scale(320));
        StartPosition = FormStartPosition.Manual;
        Place();
        NewWeb();
        Load += async delegate { await InitWeb(); };
        Resize += delegate { if (!full && WindowState != FormWindowState.Minimized) wasMax = WindowState == FormWindowState.Maximized; };
        // 인터넷이 늦게 붙거나 불러오기가 멈추면 다시 불러옴
        watch.Tick += delegate
        {
            if (ready || recovering || (DateTime.Now - navAt).TotalSeconds < (tries > 5 ? 30 : 12)) return;
            LoadApp();
        };
        FormClosed += delegate { watch.Stop(); watch.Dispose(); };
    }

    void Place()
    {
        Rectangle wa = Screen.PrimaryScreen.WorkingArea;
        int w = Math.Min(Dpi.Scale(1240), wa.Width), h = Math.Min(Dpi.Scale(860), wa.Height);
        Rectangle r = new Rectangle(wa.X + (wa.Width - w) / 2, wa.Y + (wa.Height - h) / 2, w, h);
        string[] p = Cfg.Get("win").Split(',');
        int x, y, sw, sh;
        if (p.Length == 5 && int.TryParse(p[0], out x) && int.TryParse(p[1], out y) && int.TryParse(p[2], out sw) && int.TryParse(p[3], out sh))
        {
            // 모니터를 뺐으면 기본 자리로
            foreach (var s in Screen.AllScreens)
                if (s.WorkingArea.IntersectsWith(new Rectangle(x + 40, y + 10, 40, 20))) { r = new Rectangle(x, y, sw, sh); break; }
            wasMax = p[4] == "1";
        }
        Bounds = r;
        if (wasMax) WindowState = FormWindowState.Maximized;
    }

    public void SaveBounds()
    {
        if (full) return;
        Rectangle b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        Cfg.Set("win", b.X + "," + b.Y + "," + b.Width + "," + b.Height + "," + (wasMax ? "1" : "0"));
    }

    void NewWeb()
    {
        if (web != null) { Controls.Remove(web); try { web.Dispose(); } catch { } }
        web = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.White };
        Controls.Add(web);
    }

    async System.Threading.Tasks.Task InitWeb()
    {
        try
        {
            var env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Cfg.Dir, "WebView2"));
            await web.EnsureCoreWebView2Async(env);
        }
        catch (Exception ex)
        {
            Program.LogError(ex);
            var r = MessageBox.Show("화면을 띄우는 데 필요한 Microsoft Edge WebView2를 쓸 수 없어요.\n[확인]을 누르면 Microsoft 설치 페이지를 열어요.", Program.Title, MessageBoxButtons.OKCancel, MessageBoxIcon.Warning);
            if (r == DialogResult.OK) OpenExternal("https://developer.microsoft.com/microsoft-edge/webview2/");
            Application.Exit();
            return;
        }
        var core = web.CoreWebView2;
        core.Settings.IsStatusBarEnabled = false;
        core.Settings.AreDevToolsEnabled = false;
        // 안내·구글 시트 같은 바깥 링크는 평소 쓰는 브라우저로
        core.NewWindowRequested += (s, a) => { a.Handled = true; OpenExternal(a.Uri); };
        core.NavigationStarting += (s, a) =>
        {
            if (a.Uri.StartsWith("blob:")) return;
            if (!a.Uri.StartsWith(Program.AppUrl, StringComparison.OrdinalIgnoreCase)) { a.Cancel = true; OpenExternal(a.Uri); return; }
            ready = false; navAt = DateTime.Now;
        };
        core.NavigationCompleted += (s, a) =>
        {
            if (a.IsSuccess) { ready = true; tries = 0; Text = Program.Title; }
            else if (!ready) Text = Program.Title + " - 인터넷 연결을 기다리고 있어요";
        };
        // [크게 보기]의 전체 화면
        core.ContainsFullScreenElementChanged += delegate { SetFull(core.ContainsFullScreenElement); };
        // 화면을 그리는 프로세스가 죽으면 하얀 창만 남으므로 다시 띄움
        core.ProcessFailed += (s, a) =>
        {
            Program.LogError(new Exception("webview " + a.ProcessFailedKind));
            var kind = a.ProcessFailedKind;
            if (kind == CoreWebView2ProcessFailedKind.BrowserProcessExited || kind == CoreWebView2ProcessFailedKind.RenderProcessExited)
                BeginInvoke((Action)(() => Recover(kind == CoreWebView2ProcessFailedKind.BrowserProcessExited)));
        };
        LoadApp();
        watch.Start();
    }

    async void Recover(bool browserDied)
    {
        if (recovering || IsDisposed) return;
        recovering = true;
        try
        {
            SetFull(false);
            if (browserDied) { NewWeb(); await InitWeb(); } else LoadApp();
        }
        catch (Exception ex) { Program.LogError(ex); }
        finally { recovering = false; }
    }

    void LoadApp()
    {
        if (web == null || web.CoreWebView2 == null) return;
        ready = false; navAt = DateTime.Now; tries++;
        try { web.CoreWebView2.Navigate(Program.AppUrl); } catch (Exception ex) { Program.LogError(ex); }
    }

    void SetFull(bool on)
    {
        if (on == full) return;
        if (on)
        {
            SaveBounds(); beforeFull = WindowState; full = true;
            WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.None; WindowState = FormWindowState.Maximized;
        }
        else
        {
            WindowState = FormWindowState.Normal; FormBorderStyle = FormBorderStyle.Sizable; WindowState = beforeFull; full = false;
        }
    }

    public void BringUp()
    {
        if (!Visible) Show();
        if (WindowState == FormWindowState.Minimized) WindowState = wasMax || full ? FormWindowState.Maximized : FormWindowState.Normal;
        Activate();
        Native.SetForegroundWindow(Handle);
        if (web != null) web.Focus();
    }

    public static void OpenExternal(string uri)
    {
        if (string.IsNullOrEmpty(uri) || !(uri.StartsWith("http://") || uri.StartsWith("https://"))) return;
        try { Process.Start(new ProcessStartInfo(uri) { UseShellExecute = true }); } catch { }
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x02E0) // WM_DPICHANGED: 배율이 다른 모니터로 옮김
        {
            var rc = (Native.RECT)Marshal.PtrToStructure(m.LParam, typeof(Native.RECT));
            Bounds = new Rectangle(rc.Left, rc.Top, rc.Right - rc.Left, rc.Bottom - rc.Top);
            return;
        }
        base.WndProc(ref m);
    }
}

// %LOCALAPPDATA%\JindoShare\settings.txt
static class Cfg
{
    public static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "JindoShare");
    static readonly string File_ = Path.Combine(Dir, "settings.txt");
    static readonly Dictionary<string, string> map = Load();
    public static string Get(string k) { string v; return map.TryGetValue(k, out v) ? v : ""; }
    public static void Set(string k, string v)
    {
        map[k] = v;
        try
        {
            Directory.CreateDirectory(Dir);
            var lines = new List<string>();
            foreach (var kv in map) lines.Add(kv.Key + "=" + kv.Value);
            File.WriteAllLines(File_, lines.ToArray());
        }
        catch { }
    }
    static Dictionary<string, string> Load()
    {
        var d = new Dictionary<string, string>();
        try
        {
            if (File.Exists(File_))
                foreach (var line in File.ReadAllLines(File_))
                {
                    int i = line.IndexOf('=');
                    if (i > 0) d[line.Substring(0, i)] = line.Substring(i + 1);
                }
        }
        catch { }
        return d;
    }
}

static class Dpi
{
    public static int Scale(int v) { int d = 96; try { d = Native.GetDpiForSystem(); } catch { } return v * d / 96; }
}

static class Native
{
    [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] public static extern int GetDpiForSystem();
    [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr hWnd, int id, int mods, int vk);
    [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr hWnd, int id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int RegisterWindowMessage(string name);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, int msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
