// 시간표 알리미 — Windows 프로그램 (배포용)
// 웹 앱(https://ereverse01.github.io/work/timetable-alimi/)을 창에 띄우고, 컴퓨터를 켜면 자동으로 보여 주며, 시간표가 바뀌면 알림을 띄웁니다.
// 화면과 기능은 웹 앱 그대로라서, 웹을 고치면 프로그램에도 자동으로 반영됩니다. (work/jindo-share/desktop에서 가져와 고친 것)
// 웹 → 프로그램 신호: "mode|simple", "mode|dash"(창 크기), "alert|내용"([확인했어요]를 누를 때까지 남는 알림 창. 내용이 비면 닫음 → 창에서 누르면 "newsOk"로 답함), "skin|모양;바탕;옅은색;선;글자;강조;강조 위 글자;그림(png)"(알림 창 꾸밈), "notify|내용"(방금 바뀜), "show"(날이 바뀌어 창 보여 주기), "size|s·m·l·x"(창 크기), "cool"(쿨메신저 열기 → "cool|ok" 또는 "cool|no"로 답함),
//   "find|낱말"·"reindex|낱말"(파일 이름 찾기 → "find|{json}"으로 답함), "open|번호"·"dir|번호"(찾은 파일·폴더 열기),
//   "ver"(→ "ver|1.3.0"), "update"(새 버전을 받아 바꾸고 다시 켬. 못 하면 "update|까닭"으로 답함)
// 버전을 올리면 index.html의 NEWVER도 같은 값으로 바꾸고 zip을 새로 묶을 것 (화면이 이 값과 비교해 업데이트 팝업을 띄움)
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

[assembly: AssemblyTitle("시간표 알리미")]
[assembly: AssemblyProduct("시간표 알리미")]
[assembly: AssemblyVersion("1.3.2.0")]

static class Program
{
    public const string Title = "시간표 알리미";
    public const string AppUrl = "https://ereverse01.github.io/work/timetable-alimi/";
    public const string ExeName = "TimetableAlimi";
    public static bool Restart; // 업데이트한 뒤 새 프로그램으로 다시 켬
    public static readonly int ShowMsg = Native.RegisterWindowMessage("TIMETABLEALIMI_DESKTOP_SHOW");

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
                MessageBox.Show("압축을 먼저 풀어 주세요.\n\n받은 TimetableAlimi.zip을 오른쪽 클릭 → [압축 풀기]를 한 뒤,\n풀린 폴더 안의 TimetableAlimi.exe를 실행하면 돼요.", Title, MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }
        Updater.Clean();
        bool first;
        using (var mutex = new Mutex(true, "TimetableAlimiDesktop_SingleInstance", out first))
        {
            if (!first)
            {
                if (!Updater.TakeOver()) { Native.PostMessage((IntPtr)0xffff, ShowMsg, IntPtr.Zero, IntPtr.Zero); return; }
                try { if (!mutex.WaitOne(8000)) return; } catch (AbandonedMutexException) { }
            }
            Application.ThreadException += (s, e) => LogError(e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => LogError(e.ExceptionObject as Exception);
            Run();
        }
        if (Restart) try { Process.Start(new ProcessStartInfo(Application.ExecutablePath) { UseShellExecute = false, WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory }); } catch (Exception e) { LogError(e); }
    }

    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Run() { Application.Run(new TrayApp()); }

    // 문제가 생기면 %LOCALAPPDATA%\TimetableAlimi\error.log 에 기록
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
    static readonly Keys[] Choices = { Keys.T, Keys.H, Keys.N, Keys.U, Keys.Y, Keys.None };
    readonly NotifyIcon tray;
    readonly HotkeyWindow keys;
    readonly AlimiForm form;
    readonly AlertForm alert;
    bool quitting;

    public TrayApp()
    {
        Icon ico = SystemIcons.Application;
        try { ico = new Icon(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "app.ico")); } catch { }
        form = new AlimiForm(ico);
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
        menu.Items.Add("사용 안내", null, delegate { AlimiForm.OpenExternal(Program.AppUrl + "guide.html"); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("끝내기", null, delegate { quitting = true; form.Close(); });
        menu.Opening += delegate
        {
            auto.Checked = AutoStart.On;
            foreach (ToolStripMenuItem i in hot.DropDownItems) i.Checked = (Keys)i.Tag == HotkeyWindow.Saved;
        };
        tray = new NotifyIcon { Icon = ico, Text = Program.Title, ContextMenuStrip = menu, Visible = true };
        tray.BalloonTipClicked += delegate { form.BringUp(); };
        form.Quit = delegate { quitting = true; form.Close(); };
        alert = new AlertForm(ico, form.BringUp, form.NewsOk, () => form.IsFull);
        form.Alert = alert.Set; form.Skin = alert.Wear;
        form.Notify = text => { if (alert.Waiting) alert.Ring(); else { Balloon(text); form.ShowQuietly(); } };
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
        form.FormClosed += delegate { alert.Dispose(); keys.Dispose(); tray.Visible = false; tray.Dispose(); ExitThread(); };
        form.Show();
        ShowKey();
        AutoStart.Refresh();
        Shortcut.Refresh();
        if (!keys.Register(HotkeyWindow.Saved))
            Balloon(Label(HotkeyWindow.Saved) + " 단축키를 다른 프로그램이나 바로 가기가 쓰고 있어요. 이 아이콘을 오른쪽 클릭 → [단축키]에서 다른 키를 골라 주세요.");
        FirstRun();
        if (Cfg.Get("updated") != "") { Cfg.Set("updated", ""); Balloon("새 버전(" + Updater.Now.ToString(3) + ")으로 업데이트했어요."); }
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
            if (Cfg.Get("mode") == "" ) return; // 화면이 다 뜬 뒤에
            t.Stop(); t.Dispose();
            Cfg.Set("asked", "1");
            var r = MessageBox.Show(form, "컴퓨터를 켤 때 시간표를 자동으로 띄우고,\n바탕 화면에 아이콘을 만들까요?\n\n나중에 시계 옆 알리미 아이콘을 오른쪽 클릭해 바꿀 수 있어요.",
                Program.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question);
            if (r == DialogResult.Yes) { AutoStart.Set(true); Shortcut.Create(false); }
        };
        t.Start();
    }
}

// 로그인할 때 자동 실행 (내 계정의 Run 항목만 씀, 관리자 권한 불필요)
static class AutoStart
{
    const string RunKey = @"Software\Microsoft\Windows\CurrentVersion\Run", Name = "TimetableAlimi";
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
    static string LinkPath { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "시간표 알리미.lnk"); } }
    // 새 폴더에서 실행했으면 바탕 화면 아이콘도 새 위치로
    public static void Refresh()
    {
        if (Cfg.Get("path") == Application.ExecutablePath) return;
        if (Cfg.Get("asked") == "1" && File.Exists(LinkPath)) Create(false);
        Cfg.Set("path", Application.ExecutablePath);
    }
    public static void Create(bool tell)
    {
        try
        {
            string path = LinkPath;
            Type t = Type.GetTypeFromProgID("WScript.Shell");
            object sh = Activator.CreateInstance(t);
            object l = t.InvokeMember("CreateShortcut", BindingFlags.InvokeMethod, null, sh, new object[] { path });
            Type lt = l.GetType();
            lt.InvokeMember("TargetPath", BindingFlags.SetProperty, null, l, new object[] { Application.ExecutablePath });
            lt.InvokeMember("WorkingDirectory", BindingFlags.SetProperty, null, l, new object[] { AppDomain.CurrentDomain.BaseDirectory });
            lt.InvokeMember("Save", BindingFlags.InvokeMethod, null, l, null);
            if (tell) MessageBox.Show("바탕 화면에 [시간표 알리미] 아이콘을 만들었어요.", Program.Title);
        }
        catch (Exception e) { Program.LogError(e); MessageBox.Show("바탕 화면 아이콘을 만들지 못했어요.\nTimetableAlimi.exe를 오른쪽 클릭해 직접 만들어 주세요.", Program.Title); }
    }
}

// 화면 오른쪽 아래에 떠서 [확인했어요]를 누를 때까지 남는 알림 창. 하던 입력을 가로채지 않음
class AlertForm : Form
{
    readonly Label head, text;
    readonly SkinButton see, ok;
    readonly Func<bool> ownFull;
    readonly System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer { Interval = 2000 };
    bool ring;
    // 화면에서 고른 스킨 (받기 전에는 파랑)
    string kind = "flat", worn = "";
    Color back = Color.White, soft = Hex("#e3eefa"), line = Hex("#e1e7ef"), ink = Hex("#1f2a37"), main = Hex("#2563a8"), on = Color.White;
    Image art;

    public bool Waiting { get { return text.Text != ""; } }
    protected override bool ShowWithoutActivation { get { return true; } }
    protected override CreateParams CreateParams { get { var p = base.CreateParams; p.ExStyle |= 0x08000088; p.ClassStyle |= 0x20000; return p; } } // 맨 위, 작업 표시줄에 없음, 활성화 안 함, 그림자

    public AlertForm(Icon ico, Action open, Action done, Func<bool> own)
    {
        ownFull = own; DoubleBuffered = true;
        Text = Program.Title + " 알림"; Icon = ico; FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual;
        AutoScaleMode = AutoScaleMode.None; Font = new Font("맑은 고딕", 10.5f);
        head = new Label { Text = "바뀐 시간표", AutoSize = true, Font = new Font("맑은 고딕", 12.5f, FontStyle.Bold), Location = new Point(Dpi.Scale(82), Dpi.Scale(14)), BackColor = Color.Transparent };
        text = new Label { AutoSize = true, UseMnemonic = false, Location = new Point(Dpi.Scale(82), Dpi.Scale(44)), MaximumSize = new Size(Dpi.Scale(300), 0), BackColor = Color.Transparent };
        see = new SkinButton { Text = "시간표 보기" }; see.Click += delegate { open(); };
        ok = new SkinButton { Text = "확인했어요", Strong = true }; ok.Click += delegate { Set(""); done(); };
        Controls.AddRange(new Control[] { head, text, see, ok });
        FormClosing += (o, e) => { if (e.CloseReason == CloseReason.UserClosing) e.Cancel = true; };
        timer.Tick += delegate { Refresh_(); };
        Paint_();
    }

    static Color Hex(string s) { return ColorTranslator.FromHtml(s); }
    public static Color Mix(Color a, Color b, double t) { return Color.FromArgb((int)(a.R + (b.R - a.R) * t), (int)(a.G + (b.G - a.G) * t), (int)(a.B + (b.B - a.B) * t)); }
    // 입체 스킨의 바탕 (위가 밝고 아래가 어두움). 단추도 같은 바탕을 이어 그림
    public static Brush Slope(Color c, Rectangle r) { return new System.Drawing.Drawing2D.LinearGradientBrush(r, Mix(c, Color.White, .6), Mix(c, Color.Black, .06), 90f); }
    // #rrggbbaa(비치는 색)는 바탕과 섞음
    static Color Over(string s, Color under) { s = s.Trim(); if (s.Length != 9) return Hex(s); return Mix(under, Hex(s.Substring(0, 7)), Convert.ToInt32(s.Substring(7), 16) / 255.0); }

    // "모양;바탕;옅은색;선;글자;강조;강조 위 글자;그림(png)"
    public void Wear(string s)
    {
        if (s == worn) return;
        try
        {
            string[] p = s.Split(';'); if (p.Length < 8) return;
            Color b = Over(p[1], Color.White), so = Over(p[2], b), li = Over(p[3], b), i = Over(p[4], b), m = Over(p[5], b), o = Over(p[6], m);
            Image pic; using (var ms = new MemoryStream(Convert.FromBase64String(p[7]))) using (var t = Image.FromStream(ms)) pic = new Bitmap(t);
            if (art != null) art.Dispose();
            kind = p[0]; back = b; soft = so; line = li; ink = i; main = m; on = o; art = pic; worn = s;
            Paint_();
        }
        catch (Exception e) { Program.LogError(e); }
    }
    void Paint_()
    {
        BackColor = back; text.ForeColor = ink; head.ForeColor = main;
        see.Dress(kind, back, back, ink, main); ok.Dress(kind, back, main, on, main);
        if (IsHandleCreated) Edge();
        Invalidate(true);
    }
    protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Edge(); }
    // Windows 11에서는 모서리를 둥글게, 테두리를 스킨 색으로 (Windows 10에서는 무시됨)
    void Edge()
    {
        try
        {
            int r = 2, c = ColorTranslator.ToWin32(kind == "flat" || kind == "raise" ? line : main);
            Native.DwmSetWindowAttribute(Handle, 33, ref r, 4); Native.DwmSetWindowAttribute(Handle, 34, ref c, 4);
        }
        catch { }
    }
    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        var g = e.Graphics; g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias; g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
        int w = Dpi.Scale(66), a = Dpi.Scale(kind == "cute" ? 50 : 38);
        if (kind == "raise")
        {
            using (var b = Slope(back, new Rectangle(0, 0, Width + 1, Height + 1))) g.FillRectangle(b, ClientRectangle);
            // 볼록한 동그라미 위에 그림
            int d = Dpi.Scale(52), x = Dpi.Scale(15), y = Dpi.Scale(14);
            for (int k = Dpi.Scale(5); k > 0; k--) using (var b = new SolidBrush(Color.FromArgb(14, 0, 0, 0))) g.FillEllipse(b, x - k + Dpi.Scale(2), y - k + Dpi.Scale(4), d + 2 * k, d + 2 * k);
            using (var b = new System.Drawing.Drawing2D.LinearGradientBrush(new Rectangle(x, y, d, d + 1), Color.White, soft, 90f)) g.FillEllipse(b, x, y, d, d);
            a = Dpi.Scale(30); if (art != null) g.DrawImage(art, x + (d - a) / 2, y + (d - a) / 2, a, a);
            return;
        }
        if (kind != "neon") using (var b = new SolidBrush(soft)) g.FillRectangle(b, 0, 0, w, Height);
        if (kind == "flat") using (var b = new SolidBrush(main)) g.FillRectangle(b, 0, 0, Dpi.Scale(4), Height);
        if (kind == "neon")
            for (int k = 0, n = Dpi.Scale(12); k < n; k++) using (var p = new Pen(Color.FromArgb(k < 2 ? 230 : 70 * (n - k) / n, main))) g.DrawRectangle(p, k, k, Width - 1 - 2 * k, Height - 1 - 2 * k);
        if (kind == "cute") using (var p = new Pen(main, Dpi.Scale(2) * 2)) g.DrawRectangle(p, 0, 0, Width, Height);
        if (art != null) g.DrawImage(art, (w - a) / 2 + Dpi.Scale(kind == "neon" ? 8 : 1), Dpi.Scale(14), a, a);
    }

    public void Set(string s)
    {
        text.Text = s.Trim();
        if (!Waiting) { ring = false; timer.Stop(); Hide(); return; }
        Refresh_(); timer.Start();
    }
    public void Ring() { ring = true; Refresh_(); }

    // 발표 중이거나 전체 화면이면 끝날 때까지 숨겨 둠 (수업 중 화면에 뜨지 않게)
    void Refresh_()
    {
        if (Busy()) { if (Visible) Hide(); return; }
        int m = Dpi.Scale(14), w = Dpi.Scale(396), y = Math.Max(text.Bottom + Dpi.Scale(12), Dpi.Scale(76));
        Rectangle wa = Screen.PrimaryScreen.WorkingArea;
        var r = new Rectangle(wa.Right - w - m, wa.Bottom - (y + see.Height + m) - m, w, y + see.Height + m);
        if (Bounds != r) { Bounds = r; ok.Location = new Point(w - m - ok.Width, y); see.Location = new Point(ok.Left - Dpi.Scale(8) - see.Width, y); Invalidate(); }
        if (!Visible) Show();
        Native.SetWindowPos(Handle, (IntPtr)(-1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
        if (ring) { ring = false; System.Media.SystemSounds.Asterisk.Play(); }
    }
    bool Busy()
    {
        int s; if (Native.SHQueryUserNotificationState(out s) != 0) return false;
        if (s == 3 || s == 4) return true;
        if (s != 2 || ownFull()) return false;
        Native.RECT r; IntPtr f = Native.GetForegroundWindow(); Rectangle b = Screen.PrimaryScreen.Bounds;
        return f != IntPtr.Zero && Native.GetWindowRect(f, out r) && r.Left <= b.Left && r.Top <= b.Top && r.Right >= b.Right && r.Bottom >= b.Bottom;
    }
    protected override void Dispose(bool d) { if (d) { timer.Dispose(); if (art != null) art.Dispose(); } base.Dispose(d); }
}

// 알림 창의 단추: 스킨에 맞춰 평면·입체·네온·둥근 모양으로 그림
class SkinButton : Button
{
    public bool Strong;
    string kind = "flat"; Color under, fill, ink, main; bool over, down;
    public SkinButton()
    {
        SetStyle(ControlStyles.UserPaint | ControlStyles.AllPaintingInWmPaint | ControlStyles.OptimizedDoubleBuffer, true);
        Size = new Size(Dpi.Scale(114), Dpi.Scale(38)); Cursor = Cursors.Hand;
        MouseEnter += delegate { over = true; Invalidate(); }; MouseLeave += delegate { over = down = false; Invalidate(); };
        MouseDown += delegate { down = true; Invalidate(); }; MouseUp += delegate { down = false; Invalidate(); };
    }
    public void Dress(string k, Color back, Color f, Color i, Color m) { kind = k; under = back; fill = f; ink = i; main = m; Invalidate(); }
    static System.Drawing.Drawing2D.GraphicsPath Round(RectangleF r, float q)
    {
        var p = new System.Drawing.Drawing2D.GraphicsPath(); q = Math.Min(q * 2, r.Height);
        p.AddArc(r.X, r.Y, q, q, 180, 90); p.AddArc(r.Right - q, r.Y, q, q, 270, 90); p.AddArc(r.Right - q, r.Bottom - q, q, q, 0, 90); p.AddArc(r.X, r.Bottom - q, q, q, 90, 90); p.CloseFigure(); return p;
    }
    protected override void OnPaint(PaintEventArgs e)
    {
        var g = e.Graphics; g.Clear(under);
        if (kind == "raise" && Parent != null) using (var b = AlertForm.Slope(under, new Rectangle(0, -Top, Width + 1, Parent.Height + 1))) g.FillRectangle(b, ClientRectangle);
        g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
        int drop = kind == "raise" ? Dpi.Scale(4) : 0, push = down ? drop : 0, pad = Dpi.Scale(2); float q = kind == "cute" ? 99 : Dpi.Scale(8);
        var r = new RectangleF(pad, pad + push, Width - 2 * pad - 1, Height - 2 * pad - drop - 1);
        Color f = over ? AlertForm.Mix(fill, Strong ? Color.White : main, .12) : fill;
        if (drop > 0) using (var p = Round(new RectangleF(r.X, pad + drop, r.Width, r.Height), q)) using (var b = new SolidBrush(Strong ? AlertForm.Mix(main, Color.Black, .35) : AlertForm.Mix(under, Color.Black, .25))) g.FillPath(b, p);
        using (var p = Round(r, q))
        {
            if (kind == "raise") using (var b = new System.Drawing.Drawing2D.LinearGradientBrush(new RectangleF(r.X, r.Y - 1, r.Width, r.Height + 2), AlertForm.Mix(f, Color.White, Strong ? .12 : .7), f, 90f)) g.FillPath(b, p);
            else using (var b = new SolidBrush(f)) g.FillPath(b, p);
            if (kind != "raise") using (var n = new Pen(main, Dpi.Scale(kind == "neon" ? 2 : 1))) g.DrawPath(n, p);
        }
        using (var fo = Strong ? new Font(Font, FontStyle.Bold) : new Font(Font, FontStyle.Regular)) TextRenderer.DrawText(g, Text, fo, Rectangle.Round(r), ink, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.SingleLine);
    }
}

// 숨은 창이 단축키를 받음
class HotkeyWindow : NativeWindow, IDisposable
{
    readonly Action toggle, show;
    public HotkeyWindow(Action toggle, Action show)
    {
        this.toggle = toggle; this.show = show;
        CreateHandle(new CreateParams { Caption = "TimetableAlimiHotkey" });
    }
    public static Keys Saved
    {
        get { Keys k; return Enum.TryParse(Cfg.Get("key"), out k) ? k : Keys.T; }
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

class AlimiForm : Form
{
    WebView2 web;
    bool ready, recovering, wasMax, full;
    DateTime navAt;
    int tries;
    FormWindowState beforeFull;
    readonly System.Windows.Forms.Timer watch = new System.Windows.Forms.Timer { Interval = 4000 };

    public AlimiForm(Icon ico)
    {
        Text = Program.Title; Icon = ico; BackColor = Color.White;
        MinimumSize = new Size(Dpi.Scale(320), Dpi.Scale(320));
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

    // 심플은 화면 오른쪽 아래 작은 창, 대시보드는 가운데 큰 창. 옮기거나 크기를 바꾸면 화면마다 따로 기억
    bool Simple { get { return Cfg.Get("mode") != "dash"; } }
    string WinKey { get { return Simple ? "win.simple" : "win.dash"; } }

    void Place()
    {
        Rectangle wa = Screen.PrimaryScreen.WorkingArea;
        int w = Math.Min(Dpi.Scale(Simple ? 390 : 1040), wa.Width), h = Math.Min(Dpi.Scale(Simple ? 600 : 800), wa.Height);
        Rectangle r = Simple ? new Rectangle(wa.Right - w - Dpi.Scale(12), wa.Bottom - h - Dpi.Scale(12), w, h)
                             : new Rectangle(wa.X + (wa.Width - w) / 2, wa.Y + (wa.Height - h) / 2, w, h);
        string[] p = Cfg.Get(WinKey).Split(',');
        int x, y, sw, sh;
        wasMax = false;
        if (p.Length == 5 && int.TryParse(p[0], out x) && int.TryParse(p[1], out y) && int.TryParse(p[2], out sw) && int.TryParse(p[3], out sh))
        {
            // 모니터를 뺐으면 기본 자리로
            foreach (var s in Screen.AllScreens)
                if (s.WorkingArea.IntersectsWith(new Rectangle(x + 40, y + 10, 40, 20))) { r = new Rectangle(x, y, sw, sh); break; }
            wasMax = p[4] == "1";
        }
        bool max = wasMax;
        if (WindowState != FormWindowState.Normal) WindowState = FormWindowState.Normal;
        Bounds = r;
        wasMax = max;
        if (max) WindowState = FormWindowState.Maximized;
    }

    public void SaveBounds()
    {
        if (full) return;
        Rectangle b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        Cfg.Set(WinKey, b.X + "," + b.Y + "," + b.Width + "," + b.Height + "," + (wasMax ? "1" : "0"));
    }

    public Action<string> Notify, Alert, Skin;
    public bool IsFull { get { return full && Visible && Native.GetForegroundWindow() == Handle; } }
    public void NewsOk() { Reply("newsOk"); }
    public Action Quit;

    void OnMessage(string m)
    {
        if (m == "show") { ShowQuietly(); return; }
        if (m == "ver") { Reply("ver|" + Updater.Now.ToString(3)); return; }
        if (m == "update")
        {
            Updater.Start(err =>
            {
                if (err != null) { Reply("update|" + err); return; }
                try { BeginInvoke((Action)(() => { Cfg.Set("updated", "1"); Program.Restart = true; Quit(); })); } catch (Exception ex) { Program.LogError(ex); }
            });
            return;
        }
        if (m == "cool") { string r = Cool.Open() ? "cool|ok" : "cool|no"; try { web.CoreWebView2.PostWebMessageAsString(r); } catch (Exception ex) { Program.LogError(ex); } return; }
        int i = m.IndexOf('|');
        if (i < 0) return;
        string kind = m.Substring(0, i), v = m.Substring(i + 1);
        if (kind == "notify" && v != "" && Notify != null) Notify(v.Length > 240 ? v.Substring(0, 240) : v);
        if (kind == "alert" && Alert != null) Alert(v.Length > 900 ? v.Substring(0, 900) : v);
        if (kind == "skin" && Skin != null) Skin(v);
        if (kind == "size") Resize_(v);
        if (kind == "find" || kind == "reindex") Finder.Search(v, kind == "reindex", Reply);
        if (kind == "open" || kind == "dir") Finder.Open(v, kind == "dir");
        if (kind == "mode" && (v == "simple" || v == "dash") && v != Cfg.Get("mode"))
        {
            if (Cfg.Get("mode") != "") SaveBounds();
            Cfg.Set("mode", v);
            Place();
        }
    }

    // 다른 스레드에서도 화면으로 답을 보냄
    void Reply(string s)
    {
        try { BeginInvoke((Action)(() => { try { web.CoreWebView2.PostWebMessageAsString(s); } catch (Exception ex) { Program.LogError(ex); } })); } catch { }
    }

    // 설정의 [창 크기] 단추: 지금 자리에서 크기만 바꾸고 화면 밖으로 나가지 않게
    void Resize_(string v)
    {
        if (full) return;
        if (v == "x") { WindowState = FormWindowState.Maximized; SaveBounds(); return; }
        int w = v == "s" ? 390 : v == "m" ? 760 : v == "l" ? 1200 : 0, h = v == "s" ? 600 : v == "m" ? 680 : 860;
        if (w == 0) return;
        if (WindowState != FormWindowState.Normal) WindowState = FormWindowState.Normal;
        Rectangle wa = Screen.FromControl(this).WorkingArea, b = Bounds;
        w = Math.Min(Dpi.Scale(w), wa.Width); h = Math.Min(Dpi.Scale(h), wa.Height);
        int x = b.X + (b.Width - w) / 2, y = b.Y + (b.Height - h) / 2;
        Bounds = new Rectangle(Math.Max(wa.X, Math.Min(x, wa.Right - w)), Math.Max(wa.Y, Math.Min(y, wa.Bottom - h)), w, h);
        SaveBounds();
    }

    // 하던 일(입력 중인 창)을 가로채지 않고 보여 줌
    public void ShowQuietly()
    {
        if (WindowState == FormWindowState.Minimized || !Visible)
        {
            Native.ShowWindow(Handle, wasMax ? 8 : 4); // SW_SHOWNA / SW_SHOWNOACTIVATE
            if (!Visible) Visible = true;
        }
        Native.SetWindowPos(Handle, IntPtr.Zero, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010 | 0x0040);
    }
    protected override bool ShowWithoutActivation { get { return true; } }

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
        core.WebMessageReceived += (s, a) => { string m = null; try { m = a.TryGetWebMessageAsString(); } catch { } if (m != null) OnMessage(m); };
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

// %LOCALAPPDATA%\TimetableAlimi\settings.txt
static class Cfg
{
    public static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "TimetableAlimi");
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

// 이 PC에 설치된 쿨메신저를 찾아 실행 (이미 켜져 있으면 쿨메신저가 알아서 창을 보여 줌)
static class Cool
{
    static string Find()
    {
        foreach (var root in new[] { @"SOFTWARE\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall", @"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall" })
            foreach (var hive in new[] { Microsoft.Win32.Registry.LocalMachine, Microsoft.Win32.Registry.CurrentUser })
                try
                {
                    using (var k = hive.OpenSubKey(root))
                    {
                        if (k == null) continue;
                        foreach (var n in k.GetSubKeyNames())
                            using (var i = k.OpenSubKey(n))
                            {
                                if (i == null || !Convert.ToString(i.GetValue("DisplayName")).StartsWith("CoolMessenger", StringComparison.OrdinalIgnoreCase)) continue;
                                string f = Convert.ToString(i.GetValue("DisplayIcon")).Split(',')[0].Trim('"');
                                if (Path.GetFileName(f).Equals("CoolMessenger.exe", StringComparison.OrdinalIgnoreCase) && File.Exists(f)) return f;
                            }
                    }
                }
                catch { }
        foreach (var d in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles })
            try
            {
                foreach (var dir in Directory.GetDirectories(Environment.GetFolderPath(d), "CoolMessenger*"))
                    if (File.Exists(Path.Combine(dir, "CoolMessenger.exe"))) return Path.Combine(dir, "CoolMessenger.exe");
            }
            catch { }
        return null;
    }
    public static bool Open()
    {
        string f = Find();
        if (f == null) return false;
        try
        {
            Native.AllowSetForegroundWindow(-1);
            Process.Start(new ProcessStartInfo(f) { UseShellExecute = true, WorkingDirectory = Path.GetDirectoryName(f) });
            return true;
        }
        catch (Exception e) { Program.LogError(e); return false; }
    }
}

// 새 버전으로 바꾸기. 받는 곳은 알리미 안내 페이지의 zip 하나로 정해져 있고, 화면이 다른 주소를 줄 수 없음
static class Updater
{
    public static readonly Version Now = Assembly.GetExecutingAssembly().GetName().Version;
    static readonly string[] Names = { Program.ExeName + ".exe", Program.ExeName + ".exe.config", "Microsoft.Web.WebView2.Core.dll", "Microsoft.Web.WebView2.WinForms.dll", "WebView2Loader.dll", "app.ico" };
    static int busy;
    static string Home { get { return AppDomain.CurrentDomain.BaseDirectory; } }

    // 지난번 업데이트에서 이름만 바꿔 둔 예전 파일 지우기
    public static void Clean()
    {
        foreach (var n in Names) try { File.Delete(Path.Combine(Home, n + ".old")); } catch { }
    }

    public static void Start(Action<string> done)
    {
        if (Interlocked.Exchange(ref busy, 1) == 1) return;
        ThreadPool.QueueUserWorkItem(_ =>
        {
            string err = null, tmp = Path.Combine(Cfg.Dir, "update");
            try
            {
                if (Directory.Exists(tmp)) Directory.Delete(tmp, true);
                Directory.CreateDirectory(tmp);
                Fetch(tmp);
                string exe = Path.Combine(tmp, Names[0]);
                foreach (var n in Names) if (!File.Exists(Path.Combine(tmp, n))) throw new Exception("zip에 " + n + "이 없음");
                if (AssemblyName.GetAssemblyName(exe).Version <= Now) err = "아직 새 파일이 준비되지 않았어요. 10분쯤 뒤에 다시 눌러 주세요.";
                else Swap(tmp);
            }
            catch (UnauthorizedAccessException e) { Program.LogError(e); err = "이 폴더에는 파일을 바꿀 권한이 없어요."; }
            catch (System.Net.WebException e) { Program.LogError(e); err = "새 파일을 받지 못했어요. 인터넷 연결을 확인해 주세요."; }
            catch (Exception e) { Program.LogError(e); err = "업데이트하지 못했어요. 지금 버전은 그대로예요."; }
            try { Directory.Delete(tmp, true); } catch { }
            busy = 0;
            done(err);
        });
    }

    static void Fetch(string tmp)
    {
        System.Net.ServicePointManager.SecurityProtocol |= System.Net.SecurityProtocolType.Tls12;
        var q = (System.Net.HttpWebRequest)System.Net.WebRequest.Create(Program.AppUrl + "download/TimetableAlimi.zip?t=" + DateTime.Now.Ticks);
        q.Timeout = q.ReadWriteTimeout = 20000;
        string zip = Path.Combine(tmp, "new.zip");
        using (var r = q.GetResponse())
        {
            using (var s = r.GetResponseStream()) using (var f = File.Create(zip)) s.CopyTo(f);
            if (r.ContentLength > 0 && new FileInfo(zip).Length != r.ContentLength) throw new System.Net.WebException("받다가 끊김");
        }
        using (var f = File.OpenRead(zip)) using (var z = new System.IO.Compression.ZipArchive(f))
            foreach (var e in z.Entries)
                if (Array.IndexOf(Names, e.Name) >= 0)
                    using (var s = e.Open()) using (var o = File.Create(Path.Combine(tmp, e.Name))) s.CopyTo(o);
    }

    // 켜져 있는 파일은 지울 수 없지만 이름은 바꿀 수 있음. 하나라도 실패하면 모두 되돌림
    static void Swap(string tmp)
    {
        var moved = new List<string>();
        try
        {
            foreach (var n in Names)
            {
                string to = Path.Combine(Home, n);
                if (File.Exists(to)) { File.Delete(to + ".old"); File.Move(to, to + ".old"); }
                moved.Add(to);
                File.Copy(Path.Combine(tmp, n), to);
            }
        }
        catch
        {
            foreach (var to in moved) try { if (File.Exists(to + ".old")) { File.Delete(to); File.Move(to + ".old", to); } } catch (Exception e) { Program.LogError(e); }
            throw;
        }
    }

    // 다른 폴더의 예전 버전이 켜져 있는데 새 버전을 실행했으면, 물어보고 예전 것을 끔
    public static bool TakeOver()
    {
        try
        {
            var me = Process.GetCurrentProcess();
            foreach (var p in Process.GetProcessesByName(Program.ExeName))
            {
                if (p.Id == me.Id || p.SessionId != me.SessionId) continue;
                Version v;
                if (!Version.TryParse(p.MainModule.FileVersionInfo.FileVersion, out v) || v >= Now) continue;
                if (MessageBox.Show("예전 버전의 시간표 알리미가 켜져 있어요.\n끄고 새 버전으로 바꿀까요?\n\n설정은 그대로 남아요.", Program.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return false;
                if (!p.HasExited) p.Kill();
                return p.WaitForExit(5000);
            }
        }
        catch (Exception e) { Program.LogError(e); }
        return false;
    }
}

// 내 컴퓨터에서 파일 이름으로 찾기. 목록은 메모리에만 두고 저장하거나 밖으로 보내지 않음
static class Finder
{
    class Item { public string Name, Key, Dir; public DateTime Time; public bool Folder; public string Full { get { return Path.Combine(Dir, Name); } } }
    const int Max = 400000, Show = 40;
    static readonly object gate = new object();
    // 내 폴더(금방 끝남)와 다른 드라이브(구글 드라이브처럼 느릴 수 있음)를 따로 만들어, 내 폴더 결과부터 바로 보여 줌
    static List<Item> mine = new List<Item>(), others = new List<Item>(), last = new List<Item>();
    static string lastQ = "";
    static DateTime builtAt = DateTime.MinValue;
    static bool building;
    static string waiting;

    static string Norm(string s) { return s.Normalize(System.Text.NormalizationForm.FormC).ToLowerInvariant(); }

    static List<string> Roots(bool drives)
    {
        string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), sys = Path.GetPathRoot(Environment.SystemDirectory);
        if (!drives) return new List<string> { Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments),
            Path.Combine(home, "Downloads"), Environment.GetFolderPath(Environment.SpecialFolder.MyPictures), Environment.GetEnvironmentVariable("OneDrive") };
        var list = new List<string>();
        foreach (var d in DriveInfo.GetDrives())
            try { if (d.DriveType == DriveType.Fixed && d.IsReady && !d.Name.Equals(sys, StringComparison.OrdinalIgnoreCase)) list.Add(d.Name); } catch { }
        return list;
    }

    static List<Item> Build(bool drives)
    {
        var found = new List<Item>();
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        DateTime end = DateTime.Now.AddMinutes(3);
        foreach (var root in Roots(drives))
        {
            if (string.IsNullOrEmpty(root) || !Directory.Exists(root)) continue;
            var todo = new Queue<string>(); todo.Enqueue(root);
            while (todo.Count > 0 && found.Count < Max && DateTime.Now < end)
            {
                string dir = todo.Dequeue();
                if (!seen.Add(dir.TrimEnd('\\'))) continue;
                try
                {
                    foreach (var f in new DirectoryInfo(dir).EnumerateFileSystemInfos())
                    {
                        if ((f.Attributes & (FileAttributes.Hidden | FileAttributes.System)) != 0) continue;
                        bool folder = (f.Attributes & FileAttributes.Directory) != 0;
                        if (folder && (f.Name == "node_modules" || f.Name.StartsWith(".") || f.Name.StartsWith("$"))) continue;
                        found.Add(new Item { Name = f.Name, Key = Norm(f.Name), Dir = dir, Time = f.LastWriteTime, Folder = folder });
                        // 클라우드 폴더도 재분석 지점이라, 다른 곳을 가리키는 연결(정션·심볼릭 링크)인지는 seen 과 깊이로만 막음
                        if (folder && f.FullName.Length < 240) todo.Enqueue(f.FullName);
                    }
                }
                catch { } // 권한이 없는 폴더는 건너뜀
            }
        }
        return found;
    }

    public static void Search(string q, bool rebuild, Action<string> reply)
    {
        q = q.Length > 100 ? q.Substring(0, 100) : q;
        bool start = false, ready;
        lock (gate)
        {
            ready = builtAt != DateTime.MinValue;
            if (!building && (rebuild || !ready || (DateTime.Now - builtAt).TotalMinutes > 30)) { building = start = true; }
            waiting = start && (rebuild || !ready) || !ready ? q : null; // 내 폴더 목록이 다 되면 이 낱말로 답함
            if (waiting != null) ready = false;
        }
        if (start)
        {
            var t = new Thread(() =>
            {
                try
                {
                    var a = Build(false); string w;
                    lock (gate) { mine = a; builtAt = DateTime.Now; w = waiting; waiting = null; }
                    if (w != null) reply("find|" + Result(w, false));
                    var b = Build(true);
                    lock (gate) others = b;
                }
                catch (Exception e) { Program.LogError(e); }
                string again;
                lock (gate) { building = false; again = last.Count == 0 && lastQ != "" ? lastQ : null; }
                if (again != null) reply("find|" + Result(again, true)); // 못 찾았던 낱말만 다시 답함 (보고 있는 목록이 바뀌지 않게)
            });
            t.IsBackground = true; t.Priority = ThreadPriority.BelowNormal; t.Start();
        }
        if (ready) ThreadPool.QueueUserWorkItem(_ => reply("find|" + Result(q, false)));
    }

    static string Result(string q, bool late)
    {
        var all = new List<Item>(); bool busy;
        lock (gate) { all.AddRange(mine); all.AddRange(others); busy = building; }
        var seen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        string[] words = Norm(q).Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
        var hit = new List<Item>();
        if (words.Length > 0) foreach (var i in all) if (Array.TrueForAll(words, w => i.Key.Contains(w)) && seen.Add(i.Full)) hit.Add(i);
        hit.Sort((a, b) => { bool x = a.Key.StartsWith(words[0], StringComparison.Ordinal), y = b.Key.StartsWith(words[0], StringComparison.Ordinal); return x != y ? (x ? -1 : 1) : b.Time.CompareTo(a.Time); });
        bool more = hit.Count > Show;
        if (more) hit.RemoveRange(Show, hit.Count - Show);
        lock (gate) { last = hit; lastQ = q; }
        var sb = new System.Text.StringBuilder("{\"q\":" + Json(q) + ",\"busy\":" + (busy ? "true" : "false") + ",\"more\":" + (more ? "true" : "false") + ",\"late\":" + (late ? "true" : "false") + ",\"items\":[");
        for (int n = 0; n < hit.Count; n++)
            sb.Append(n > 0 ? "," : "").Append("{\"i\":" + n + ",\"n\":" + Json(hit[n].Name) + ",\"d\":" + Json(hit[n].Dir) + ",\"t\":" + Json(hit[n].Time.ToString("yyyy-MM-dd")) + ",\"f\":" + (hit[n].Folder ? "true" : "false") + "}");
        return sb.Append("]}").ToString();
    }

    static string Json(string s)
    {
        var sb = new System.Text.StringBuilder("\"");
        foreach (char c in s) if (c == '"' || c == '\\') sb.Append('\\').Append(c); else if (c < ' ' || char.IsSurrogate(c)) sb.Append("\\u" + ((int)c).ToString("x4")); else sb.Append(c);
        return sb.Append('"').ToString();
    }

    // 화면이 경로를 보낼 수는 없고, 방금 찾은 목록의 번호로만 엶. 실행 파일은 실행하지 않고 들어 있는 폴더를 보여 줌
    public static void Open(string v, bool dir)
    {
        int n; Item i;
        lock (gate) { if (!int.TryParse(v, out n) || n < 0 || n >= last.Count) return; i = last[n]; }
        string path = i.Full;
        try
        {
            if (!File.Exists(path) && !Directory.Exists(path)) { MessageBox.Show("파일이 옮겨졌거나 지워졌어요.\n[목록 새로 만들기]를 눌러 주세요.", Program.Title); return; }
            string ext = Path.GetExtension(path).ToLowerInvariant();
            const string docs = " .hwp .hwpx .hwt .hml .doc .docx .rtf .xls .xlsx .csv .cell .ppt .pptx .show .pdf .txt .md .jpg .jpeg .png .gif .bmp .webp .heic .tif .tiff .mp4 .mov .avi .mkv .wmv .mp3 .wav .m4a .zip .7z .alz .egg ";
            Native.AllowSetForegroundWindow(-1);
            if (!dir && (i.Folder || (ext != "" && docs.Contains(" " + ext + " ")))) Process.Start(new ProcessStartInfo(path) { UseShellExecute = true });
            else Process.Start("explorer.exe", "/select,\"" + path + "\"");
        }
        catch (Exception e) { Program.LogError(e); }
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
    [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int cmd);
    [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int w, int h, uint flags);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT r);
    [DllImport("dwmapi.dll")] public static extern int DwmSetWindowAttribute(IntPtr hWnd, int attr, ref int value, int size);
    [DllImport("shell32.dll")] public static extern int SHQueryUserNotificationState(out int state);
    [DllImport("user32.dll")] public static extern bool AllowSetForegroundWindow(int pid);
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
}
