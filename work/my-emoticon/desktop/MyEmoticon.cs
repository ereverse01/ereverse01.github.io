// 나만의 이모티콘 — Windows 프로그램
// 단축키를 누르면 작은 창이 뜨고, 이모티콘을 누르면 쓰던 창(쿨메신저 쪽지 등)에 그림으로 붙습니다.
// 이모티콘은 [문서 → 나만의 이모티콘] 폴더의 그림 파일입니다. 그 안에 폴더를 만들면 묶음(탭)이 됩니다.
// 인터넷을 쓰지 않습니다. 빌드: build.cmd (Windows에 들어 있는 C# 컴파일러라 C# 5 문법까지만)
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("나만의 이모티콘")]
[assembly: AssemblyProduct("나만의 이모티콘")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program
{
    public const string Title = "나만의 이모티콘";
    public const string GuideUrl = "https://ereverse01.github.io/work/my-emoticon/";
    public static readonly int ShowMsg = Native.RegisterWindowMessage("MYEMOTICON_SHOW");

    [STAThread]
    static void Main()
    {
        try { Native.SetProcessDpiAwarenessContext((IntPtr)(-4)); } catch { }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        // 압축을 풀지 않고 실행하면 옆에 있어야 할 폴더가 없음
        if (!Directory.Exists(Store.Root) && !Directory.Exists(Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "기본 이모티콘")))
        {
            Info("압축을 먼저 풀어 주세요.\n\n받은 MyEmoticon.zip을 오른쪽 클릭 → [압축 풀기]를 한 뒤,\n풀린 폴더 안의 MyEmoticon을 실행하면 돼요.");
            return;
        }
        bool first;
        using (var mutex = new Mutex(true, "MyEmoticon_SingleInstance", out first))
        {
            if (!first) { Native.PostMessage((IntPtr)0xffff, ShowMsg, IntPtr.Zero, IntPtr.Zero); return; }
            Application.ThreadException += (s, e) => LogError(e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => LogError(e.ExceptionObject as Exception);
            Application.Run(new TrayApp());
        }
    }

    // 문제가 생기면 %LOCALAPPDATA%\MyEmoticon\error.log 에 기록
    public static void LogError(Exception ex)
    {
        try
        {
            Directory.CreateDirectory(Cfg.Dir);
            File.AppendAllText(Path.Combine(Cfg.Dir, "error.log"), DateTime.Now.ToString("s") + " " + ex + Environment.NewLine);
        }
        catch { }
    }

    public static void Info(string text) { MessageBox.Show(text, Title, MessageBoxButtons.OK, MessageBoxIcon.Information); }

    public static void Open(string target)
    {
        try { Process.Start(new ProcessStartInfo(target) { UseShellExecute = true }); } catch (Exception ex) { LogError(ex); }
    }
}

class Hot
{
    public string Id, Label; public int Mods, Key;
    public Hot(string id, string label, int mods, int key) { Id = id; Label = label; Mods = mods; Key = key; }
    public static readonly Hot[] All =
    {
        new Hot("ctrlalt.", "Ctrl+Alt+. (마침표)", 3, 0xBE),
        new Hot("alt.", "Alt+. (마침표)", 1, 0xBE),
        new Hot("ctrlaltE", "Ctrl+Alt+E", 3, 'E'),
        new Hot("ctrlaltI", "Ctrl+Alt+I", 3, 'I'),
        new Hot("none", "쓰지 않음", 0, 0)
    };
    public static Hot Saved
    {
        get { string id = Cfg.Get("key"); foreach (var h in All) if (h.Id == id) return h; return All[0]; }
    }
}

// 알림 영역 아이콘 + 단축키. "끝내기"를 누르기 전까지 계속 켜져 있음
class TrayApp : ApplicationContext
{
    readonly NotifyIcon tray;
    readonly KeyWindow keys;
    readonly Picker picker;

    public TrayApp()
    {
        Icon ico = SystemIcons.Application;
        try { ico = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
        bool fresh = Store.Prepare();
        picker = new Picker(ico, Balloon);
        keys = new KeyWindow(picker);

        var menu = new ContextMenuStrip();
        menu.Items.Add("이모티콘 창 열기", null, delegate { picker.Open(); });
        menu.Items.Add("이모티콘 폴더 열기", null, delegate { Program.Open(Store.Root); });
        menu.Items.Add(new ToolStripSeparator());
        var auto = new ToolStripMenuItem("컴퓨터 켤 때 자동 실행");
        auto.Click += delegate { AutoStart.Set(!AutoStart.On); };
        menu.Items.Add(auto);
        var hot = new ToolStripMenuItem("단축키");
        foreach (var h in Hot.All)
        {
            Hot k = h;
            hot.DropDownItems.Add(new ToolStripMenuItem(k.Label, null, delegate { ChangeKey(k); }) { Tag = k });
        }
        menu.Items.Add(hot);
        menu.Items.Add("사용 안내", null, delegate { Program.Open(Program.GuideUrl); });
        menu.Items.Add(new ToolStripSeparator());
        menu.Items.Add("끝내기", null, delegate { ExitThread(); });
        menu.Opening += delegate
        {
            auto.Checked = AutoStart.On;
            foreach (ToolStripMenuItem i in hot.DropDownItems) i.Checked = i.Tag == Hot.Saved;
        };
        tray = new NotifyIcon { Icon = ico, ContextMenuStrip = menu, Visible = true };
        tray.MouseClick += (o, e) => { if (e.Button == MouseButtons.Left) picker.Toggle(); };
        ShowKey();
        AutoStart.Refresh();
        if (!keys.Register(Hot.Saved))
            Balloon(Hot.Saved.Label + " 단축키를 다른 프로그램이 쓰고 있어요. 이 아이콘을 오른쪽 클릭 → [단축키]에서 다른 키를 골라 주세요.");
        else if (fresh)
        {
            Balloon("시계 옆에 켜져 있어요. " + Hot.Saved.Label + " 를 누르면 이모티콘 창이 열려요.");
            AutoStart.Set(MessageBox.Show("컴퓨터를 켤 때 저절로 켜지게 할까요?", Program.Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question) == DialogResult.Yes);
            picker.Open();
        }
    }

    void ShowKey() { tray.Text = Program.Title + (Hot.Saved.Key == 0 ? "" : " (" + Hot.Saved.Label + ")"); }
    void Balloon(string text) { tray.ShowBalloonTip(5000, Program.Title, text, ToolTipIcon.Info); }

    void ChangeKey(Hot k)
    {
        if (!keys.Register(k))
        {
            keys.Register(Hot.Saved);
            Program.Info(k.Label + " 는 다른 프로그램이 이미 쓰고 있어요.\n다른 키를 골라 주세요.");
            return;
        }
        Cfg.Set("key", k.Id); ShowKey();
    }

    protected override void ExitThreadCore()
    {
        keys.Dispose(); picker.Dispose(); tray.Visible = false; tray.Dispose();
        base.ExitThreadCore();
    }
}

class KeyWindow : NativeWindow
{
    readonly Picker picker;
    public KeyWindow(Picker p) { picker = p; CreateHandle(new CreateParams { Caption = "MyEmoticonHotkey" }); }
    public bool Register(Hot k)
    {
        Native.UnregisterHotKey(Handle, 1);
        return k.Key == 0 || Native.RegisterHotKey(Handle, 1, k.Mods | 0x4000, k.Key); // 누르고 있어도 한 번만
    }
    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312) { picker.Toggle(); return; }
        if (m.Msg == Program.ShowMsg && Program.ShowMsg != 0) { picker.Open(); return; }
        base.WndProc(ref m);
    }
    public void Dispose() { Native.UnregisterHotKey(Handle, 1); DestroyHandle(); }
}

// 이모티콘 창. 윈도우+. 창처럼 떠도 쪽지창의 커서를 빼앗지 않음(WS_EX_NOACTIVATE).
// 안에 단추 같은 컨트롤을 넣으면 커서를 빼앗을 수 있어서 모두 직접 그림
class Picker : Form
{
    const string All = "전체", Recent = "최근";
    static readonly int[] Sizes = { 80, 120, 180, 260 };
    static readonly string[] SizeNames = { "작게", "보통", "크게", "아주 크게" };
    const int Cols = 5;

    class Spot { public Rectangle R; public Action Do; public string Text; public bool On; }

    readonly Action<string> balloon;
    readonly List<Spot> bar = new List<Spot>();
    readonly System.Windows.Forms.Timer outside = new System.Windows.Forms.Timer { Interval = 40 };
    readonly System.Windows.Forms.Timer paste = new System.Windows.Forms.Timer { Interval = 90 };
    readonly Native.WinEventProc hookProc;
    readonly IntPtr hook;
    readonly ToolTip tip = new ToolTip();
    readonly Font small = new Font("Malgun Gothic", 9f), icons = new Font("Malgun Gothic", 12f, FontStyle.Bold);
    readonly int cell = Dpi.Scale(84), pad = Dpi.Scale(10), line = Dpi.Scale(30);
    ContextMenuStrip menu;
    List<string> files = new List<string>();
    string tab = All, hoverFile;
    Rectangle grid;
    int scroll, hover = -1;
    bool pinned, busy, dragging;
    Point dragFrom;
    IntPtr target;   // 이모티콘을 붙일 창 (마지막으로 쓰던 다른 프로그램)

    public Picker(Icon ico, Action<string> balloon)
    {
        this.balloon = balloon;
        Text = Program.Title; Icon = ico;
        FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; StartPosition = FormStartPosition.Manual;
        BackColor = Color.White; DoubleBuffered = true;
        tab = Cfg.Get("tab"); if (tab == "") tab = All;
        IntPtr h = Handle;
        Thumbs.Ready = delegate { try { BeginInvoke((Action)Invalidate); } catch { } };
        outside.Tick += delegate { WatchOutside(); };
        paste.Tick += delegate { paste.Stop(); SendPaste(); };
        Remember(Native.GetForegroundWindow());
        hookProc = (a, b, hwnd, c, d, t1, t2) => Remember(hwnd);
        hook = Native.SetWinEventHook(3, 3, IntPtr.Zero, hookProc, 0, 0, 0); // 앞에 있는 창이 바뀔 때
        foreach (var f in Store.List(All)) Thumbs.Get(f, cell - Dpi.Scale(12)); // 처음 열 때 바로 보이게 미리 읽음
    }

    protected override bool ShowWithoutActivation { get { return true; } }
    protected override CreateParams CreateParams
    {
        get
        {
            var p = base.CreateParams;
            p.ExStyle |= 0x08000000 | 0x8 | 0x80; // NOACTIVATE, TOPMOST, TOOLWINDOW
            p.ClassStyle |= 0x20000;              // 그림자
            return p;
        }
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x21) { m.Result = (IntPtr)3; return; } // 눌러도 활성화하지 않음
        if (m.Msg == 0x0312) { Shut(); return; }             // Esc
        base.WndProc(ref m);
    }

    protected override void Dispose(bool disposing)
    {
        if (disposing)
        {
            if (hook != IntPtr.Zero) Native.UnhookWinEvent(hook);
            outside.Dispose(); paste.Dispose(); tip.Dispose();
        }
        base.Dispose(disposing);
    }

    void Remember(IntPtr w)
    {
        if (w == IntPtr.Zero) return;
        uint pid; Native.GetWindowThreadProcessId(w, out pid);
        if (pid == (uint)Process.GetCurrentProcess().Id) return;
        var sb = new StringBuilder(128); Native.GetClassName(w, sb, 128);
        string c = sb.ToString();
        // 작업 표시줄·바탕 화면은 붙일 곳이 아님 (알림 영역 아이콘을 눌러 열어도 쓰던 창을 기억하게)
        if (c == "Shell_TrayWnd" || c == "Shell_SecondaryTrayWnd" || c == "NotifyIconOverflowWindow"
            || c == "TopLevelWindowForOverflowXamlIsland" || c == "Progman" || c == "WorkerW") return;
        bool moved = w != target;
        target = w;
        if (moved && Visible && !pinned && !busy) Shut(); // 다른 창으로 옮겨 가면 닫음
    }

    public void Toggle() { if (Visible) Shut(); else Open(); }

    public void Open()
    {
        if (busy) return;
        Reload();
        if (!Visible)
        {
            Location = Place();
            Native.GetAsyncKeyState(1); Native.GetAsyncKeyState(2);
            Show();
        }
        GrabEsc();
        outside.Start();
    }

    void Shut()
    {
        outside.Stop();
        Native.UnregisterHotKey(Handle, 2);
        if (menu != null) menu.Close();
        tip.Hide(this); hover = -1; hoverFile = null;
        Hide();
    }

    // 창이 떠 있는 동안만 Esc로 닫기. 고정했을 때는 다른 프로그램의 Esc를 막지 않음
    void GrabEsc()
    {
        Native.UnregisterHotKey(Handle, 2);
        if (!pinned) Native.RegisterHotKey(Handle, 2, 0, 0x1B);
    }

    // 글자 커서 옆, 커서 위치를 모르면 마우스 옆
    Point Place()
    {
        Point p = Cursor.Position;
        var g = new Native.GUITHREADINFO(); g.cbSize = Marshal.SizeOf(typeof(Native.GUITHREADINFO));
        uint pid;
        if (Native.GetGUIThreadInfo(Native.GetWindowThreadProcessId(Native.GetForegroundWindow(), out pid), ref g) && g.hwndCaret != IntPtr.Zero)
        {
            var c = new Point(g.left, g.bottom);
            if (Native.ClientToScreen(g.hwndCaret, ref c)) p = c;
        }
        Rectangle wa = Screen.FromPoint(p).WorkingArea;
        int gap = Dpi.Scale(12), x = p.X + gap, y = p.Y + gap;
        if (y + Height > wa.Bottom) y = p.Y - Height - Dpi.Scale(32);
        return new Point(Math.Max(wa.Left, Math.Min(x, wa.Right - Width)), Math.Max(wa.Top, Math.Min(y, wa.Bottom - Height)));
    }

    void WatchOutside()
    {
        int l = Native.GetAsyncKeyState(1), r = Native.GetAsyncKeyState(2);
        if (busy || ((l | r) & 0x8001) == 0) return;
        Point p = Cursor.Position;
        if (Bounds.Contains(p)) return;
        if (menu != null && menu.Visible)
        {
            if (menu.Bounds.Contains(p)) return;
            menu.Close();
        }
        if (!pinned) Shut();
    }

    // ---------- 화면 ----------
    void Reload()
    {
        var tabs = new List<string> { Recent, All };
        tabs.AddRange(Store.Groups());
        if (!tabs.Contains(tab)) tab = All;
        files = Store.List(tab);
        LayOut(tabs);
        Invalidate();
    }

    void SetTab(string t) { tab = t; scroll = 0; Cfg.Set("tab", t); Reload(); }

    void LayOut(List<string> tabs)
    {
        bar.Clear();
        int w = Cols * cell + pad * 2 + Dpi.Scale(8), y = pad, x = pad, btn = Dpi.Scale(30);
        int right = w - pad;
        bar.Add(new Spot { R = new Rectangle(right - btn, y, btn, line), Text = "×", Do = Shut });
        bar.Add(new Spot { R = new Rectangle(right - btn - Dpi.Scale(48), y, Dpi.Scale(46), line), Text = "고정", On = pinned, Do = delegate { pinned = !pinned; GrabEsc(); Reload(); } });
        bar.Add(new Spot { R = new Rectangle(right - btn - Dpi.Scale(110), y, Dpi.Scale(60), line), Text = "+ 추가", Do = AddMenu });
        y += line + Dpi.Scale(6);
        foreach (string s in tabs)
        {
            string t = s;
            int tw = Math.Min(TextRenderer.MeasureText(t, small).Width + Dpi.Scale(16), w - pad * 2);
            if (x + tw > right) { x = pad; y += line + Dpi.Scale(4); }
            bar.Add(new Spot { R = new Rectangle(x, y, tw, line), Text = t, On = t == tab, Do = delegate { SetTab(t); } });
            x += tw + Dpi.Scale(4);
        }
        y += line + Dpi.Scale(8);
        grid = new Rectangle(pad, y, Cols * cell, cell * 4);
        y = grid.Bottom + Dpi.Scale(8);
        x = pad + Dpi.Scale(44);
        for (int i = 0; i < Sizes.Length; i++)
        {
            int n = Sizes[i];
            int sw = TextRenderer.MeasureText(SizeNames[i], small).Width + Dpi.Scale(12);
            bar.Add(new Spot { R = new Rectangle(x, y, sw, line), Text = SizeNames[i], On = Size0 == n, Do = delegate { Cfg.Set("size", n.ToString()); Reload(); } });
            x += sw + Dpi.Scale(3);
        }
        ClientSize = new Size(w, y + line + pad);
        Scroll0(0);
        if (Visible)
        {
            Rectangle wa = Screen.FromControl(this).WorkingArea;
            if (Bottom > wa.Bottom) Top = Math.Max(wa.Top, wa.Bottom - Height);
        }
    }

    static int Size0 { get { int n; return int.TryParse(Cfg.Get("size"), out n) && Array.IndexOf(Sizes, n) >= 0 ? n : 120; } }
    int MaxScroll { get { return Math.Max(0, (files.Count + Cols - 1) / Cols * cell - grid.Height); } }
    void Scroll0(int d) { scroll = Math.Max(0, Math.Min(MaxScroll, scroll + d)); }

    int IndexAt(Point p)
    {
        if (!grid.Contains(p)) return -1;
        int i = (p.Y - grid.Y + scroll) / cell * Cols + (p.X - grid.X) / cell;
        return i < files.Count ? i : -1;
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        Graphics g = e.Graphics;
        g.SmoothingMode = SmoothingMode.AntiAlias;
        Color ink = Color.FromArgb(45, 45, 55), mute = Color.FromArgb(105, 105, 120), soft = Color.FromArgb(255, 240, 205), on = Color.FromArgb(255, 209, 102);
        TextFormatFlags mid = TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter | TextFormatFlags.EndEllipsis | TextFormatFlags.NoPrefix;
        TextRenderer.DrawText(g, Program.Title, icons, new Rectangle(pad, pad, Width / 2, line), ink, TextFormatFlags.VerticalCenter | TextFormatFlags.Left);
        TextRenderer.DrawText(g, "크기", small, new Rectangle(pad, grid.Bottom + Dpi.Scale(8), Dpi.Scale(44), line), mute, TextFormatFlags.VerticalCenter | TextFormatFlags.Left);
        Point m = PointToClient(Cursor.Position);
        foreach (var s in bar)
        {
            if (s.On || s.R.Contains(m)) using (var b = new SolidBrush(s.On ? on : soft)) using (var path = Round(s.R, Dpi.Scale(8))) g.FillPath(b, path);
            TextRenderer.DrawText(g, s.Text, small, s.R, ink, mid);
        }
        g.SetClip(grid);
        int box = cell - Dpi.Scale(12);
        for (int i = scroll / cell * Cols; i < files.Count; i++)
        {
            var r = new Rectangle(grid.X + i % Cols * cell, grid.Y + i / Cols * cell - scroll, cell, cell);
            if (r.Top > grid.Bottom) break;
            if (i == hover) using (var b = new SolidBrush(soft)) using (var path = Round(Rectangle.Inflate(r, -Dpi.Scale(2), -Dpi.Scale(2)), Dpi.Scale(10))) g.FillPath(b, path);
            Bitmap t = Thumbs.Get(files[i], box);
            if (t != null) g.DrawImage(t, r.X + (cell - t.Width) / 2, r.Y + (cell - t.Height) / 2, t.Width, t.Height);
            else TextRenderer.DrawText(g, Thumbs.Failed(files[i]) ? "못 읽는\n그림" : "…", small, r, mute, TextFormatFlags.HorizontalCenter | TextFormatFlags.VerticalCenter);
        }
        if (files.Count == 0)
            TextRenderer.DrawText(g, tab == Recent ? "아직 쓴 이모티콘이 없어요." : "[+ 추가]를 눌러 이모티콘을 넣어 주세요.", small, grid, mute, mid);
        g.ResetClip();
        if (MaxScroll > 0)
        {
            int h = Math.Max(Dpi.Scale(24), grid.Height * grid.Height / (grid.Height + MaxScroll));
            using (var b = new SolidBrush(Color.FromArgb(205, 205, 215)))
                g.FillRectangle(b, grid.Right + Dpi.Scale(4), grid.Y + (grid.Height - h) * scroll / MaxScroll, Dpi.Scale(5), h);
        }
        using (var p = new Pen(Color.FromArgb(200, 200, 210))) g.DrawRectangle(p, 0, 0, Width - 1, Height - 1);
    }

    static GraphicsPath Round(Rectangle r, int d)
    {
        var p = new GraphicsPath(); d *= 2;
        p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
        p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
        p.CloseFigure(); return p;
    }

    // ---------- 마우스 ----------
    protected override void OnMouseWheel(MouseEventArgs e) { Scroll0(-Math.Sign(e.Delta) * cell); SetHover(PointToClient(Cursor.Position)); Invalidate(); }
    protected override void OnMouseLeave(EventArgs e) { SetHover(new Point(-1, -1)); Invalidate(); }

    void SetHover(Point p)
    {
        hover = IndexAt(p);
        string f = hover < 0 ? null : files[hover];
        if (f == hoverFile) return;
        hoverFile = f;
        tip.SetToolTip(this, f == null ? null : Path.GetFileNameWithoutExtension(f));
    }

    protected override void OnMouseMove(MouseEventArgs e)
    {
        if (dragging) { Location = new Point(Left + e.X - dragFrom.X, Top + e.Y - dragFrom.Y); return; }
        SetHover(e.Location); Invalidate();
    }

    protected override void OnMouseDown(MouseEventArgs e)
    {
        if (e.Button != MouseButtons.Left || e.Y > pad + line) return;
        foreach (var s in bar) if (s.R.Contains(e.Location)) return;
        dragging = true; dragFrom = e.Location; // 제목 부분을 끌어서 옮기기
    }

    protected override void OnMouseUp(MouseEventArgs e)
    {
        if (dragging) { dragging = false; return; }
        int i = IndexAt(e.Location);
        if (e.Button == MouseButtons.Right) { if (i >= 0) ItemMenu(files[i], e.Location); return; }
        if (e.Button != MouseButtons.Left) return;
        if (i >= 0) { Pick(files[i], true); return; }
        foreach (var s in bar) if (s.R.Contains(e.Location)) { s.Do(); return; }
    }

    // ---------- 붙이기 ----------
    void Pick(string file, bool send)
    {
        try
        {
            using (Bitmap src = Pic.Load(file))
            using (Bitmap b = Pic.Fit(src, Size0, Color.White)) // 투명한 곳이 검게 나오는 프로그램이 있어 흰 바탕으로
                Clipboard.SetDataObject(new DataObject(DataFormats.Bitmap, b), true, 8, 60);
        }
        catch (ExternalException) { balloon("다른 프로그램이 복사 기능을 쓰고 있어요. 한 번 더 눌러 주세요."); return; }
        catch (Exception ex) { Program.LogError(ex); balloon("이 그림은 읽을 수 없어요. PNG나 JPG로 다시 저장해 주세요."); return; }
        Store.Used(file);
        if (!pinned) Shut();
        if (!send || target == IntPtr.Zero || !Native.IsWindow(target)) { balloon("복사했어요. 쪽지창에서 Ctrl+V를 눌러 주세요."); return; }
        if (Native.GetForegroundWindow() != target) Native.SetForegroundWindow(target);
        paste.Stop(); paste.Start();
    }

    void SendPaste()
    {
        // 다른 창으로 바뀌었으면 엉뚱한 곳에 붙이지 않음
        if (Native.GetForegroundWindow() != target) { balloon("복사했어요. 쪽지창을 누르고 Ctrl+V를 눌러 주세요."); return; }
        Native.keybd_event(0x11, 0x1D, 0, UIntPtr.Zero); Native.keybd_event(0x56, 0x2F, 0, UIntPtr.Zero);
        Native.keybd_event(0x56, 0x2F, 2, UIntPtr.Zero); Native.keybd_event(0x11, 0x1D, 2, UIntPtr.Zero);
        if (pinned && tab == Recent) Reload();
    }

    // ---------- 추가·정리 ----------
    void Popup(Point at, params ToolStripItem[] items)
    {
        if (menu != null) menu.Dispose();
        menu = new ContextMenuStrip { Font = small };
        menu.Items.AddRange(items);
        menu.Show(this, at);
    }

    // 창을 띄우는 일은 이모티콘 창을 잠깐 숨기고 함
    ToolStripMenuItem Item(string text, Action act)
    {
        return new ToolStripMenuItem(text, null, delegate
        {
            BeginInvoke((Action)delegate
            {
                IntPtr back = target;
                Shut(); busy = true;
                try { act(); }
                catch (Exception ex) { Program.LogError(ex); Program.Info("하지 못했어요.\n" + ex.Message); }
                finally { busy = false; }
                target = back;
                if (back != IntPtr.Zero && Native.IsWindow(back)) Native.SetForegroundWindow(back);
                Open();
            });
        });
    }

    string Folder { get { return tab == All || tab == Recent ? Store.Root : Path.Combine(Store.Root, tab); } }

    void AddMenu()
    {
        Popup(new Point(Width - Dpi.Scale(150), pad + line),
            Item("그림 파일 고르기…", AddFiles),
            Item("복사한 그림 넣기", AddClipboard),
            Item("여러 개가 모인 그림 잘라 넣기…", AddSheet),
            new ToolStripSeparator(),
            Item("새 묶음(탭) 만들기…", AddGroup),
            new ToolStripMenuItem("이모티콘 폴더 열기", null, delegate { Shut(); Program.Open(Folder); }));
    }

    void ItemMenu(string f, Point at)
    {
        Popup(at,
            new ToolStripMenuItem("복사만 하기", null, delegate { Pick(f, false); }),
            Item("이름 바꾸기…", delegate
            {
                string n = Ask.Text("새 이름", Path.GetFileNameWithoutExtension(f));
                if (n == "") return;
                string to = Path.Combine(Path.GetDirectoryName(f), n + Path.GetExtension(f));
                if (File.Exists(to)) { Program.Info("같은 이름이 이미 있어요."); return; }
                File.Move(f, to);
            }),
            new ToolStripMenuItem("파일 위치 열기", null, delegate { Shut(); Process.Start("explorer.exe", "/select,\"" + f + "\""); }),
            Item("지우기 (휴지통으로)", delegate
            {
                Microsoft.VisualBasic.FileIO.FileSystem.DeleteFile(f, Microsoft.VisualBasic.FileIO.UIOption.OnlyErrorDialogs, Microsoft.VisualBasic.FileIO.RecycleOption.SendToRecycleBin);
            }));
    }

    const string Filter = "그림 파일|*.png;*.jpg;*.jpeg;*.gif;*.bmp";

    void AddFiles()
    {
        using (var d = new OpenFileDialog { Title = "이모티콘으로 넣을 그림 고르기", Filter = Filter, Multiselect = true })
        {
            if (d.ShowDialog() != DialogResult.OK) return;
            int bad = 0;
            foreach (string f in d.FileNames)
                try { using (var b = Pic.Load(f)) Store.Save(b, Folder, Path.GetFileNameWithoutExtension(f)); }
                catch (Exception ex) { bad++; Program.LogError(ex); }
            if (bad > 0) Program.Info("그림 " + bad + "개는 읽지 못했어요.\nPNG나 JPG로 다시 저장해서 넣어 주세요.");
            Show0();
        }
    }

    void AddClipboard()
    {
        using (Bitmap b = Pic.FromClipboard())
        {
            if (b == null) { Program.Info("복사한 그림이 없어요.\n챗GPT 그림에서 오른쪽 클릭 → [이미지 복사]를 한 뒤 다시 눌러 주세요."); return; }
            string n = Ask.Text("이모티콘 이름", "이모티콘");
            if (n == "") return;
            Store.Save(b, Folder, n); Show0();
        }
    }

    void AddSheet()
    {
        using (var d = new OpenFileDialog { Title = "여러 이모티콘이 모인 그림 고르기", Filter = Filter })
        {
            if (d.ShowDialog() != DialogResult.OK) return;
            Bitmap b;
            try { b = Pic.Load(d.FileName, false); } // 가장자리를 자르면 칸이 어긋나므로 그대로
            catch { Program.Info("이 그림은 읽을 수 없어요. PNG나 JPG로 다시 저장해 주세요."); return; }
            using (b) using (var s = new SheetForm(b, Icon))
            {
                if (s.ShowDialog() != DialogResult.OK) return;
                string n = Path.GetFileNameWithoutExtension(d.FileName);
                int i = 0;
                foreach (var part in Pic.Split(b, s.Across, s.Down)) using (part) Store.Save(part, Folder, n + " " + (++i).ToString("00"));
                Show0();
            }
        }
    }

    void AddGroup()
    {
        string n = Ask.Text("새 묶음 이름 (예: 우리 반, 감사)", "");
        if (n == "") return;
        if (n == All || n == Recent) { Program.Info("이 이름은 쓸 수 없어요."); return; }
        Directory.CreateDirectory(Path.Combine(Store.Root, n));
        tab = n; Cfg.Set("tab", n);
    }

    // 넣은 뒤 바로 보이는 탭으로 (새 그림이 맨 앞)
    void Show0() { if (tab == Recent) tab = All; scroll = 0; }
}

// 여러 개가 모인 그림을 가로·세로 칸 수로 자르기
class SheetForm : Form
{
    readonly NumericUpDown a = new NumericUpDown { Minimum = 1, Maximum = 12, Value = 3 }, b = new NumericUpDown { Minimum = 1, Maximum = 12, Value = 3 };
    public int Across { get { return (int)a.Value; } }
    public int Down { get { return (int)b.Value; } }

    public SheetForm(Bitmap pic, Icon ico)
    {
        Text = "몇 칸으로 자를까요?"; Icon = ico; Font = new Font("Malgun Gothic", 9f);
        FormBorderStyle = FormBorderStyle.FixedDialog; MaximizeBox = MinimizeBox = false; StartPosition = FormStartPosition.CenterScreen; TopMost = true;
        int m = Dpi.Scale(12), side = Dpi.Scale(420), h = Dpi.Scale(28);
        ClientSize = new Size(side + m * 2, side + h * 2 + m * 4);
        var box = new PictureBox { Bounds = new Rectangle(m, m, side, side), BackColor = Color.White };
        box.Paint += (o, e) =>
        {
            double k = Math.Min((double)side / pic.Width, (double)side / pic.Height);
            int w = (int)(pic.Width * k), t = (int)(pic.Height * k), x = (side - w) / 2, y = (side - t) / 2;
            e.Graphics.DrawImage(pic, x, y, w, t);
            using (var p = new Pen(Color.FromArgb(230, 60, 60), Dpi.Scale(2)))
            {
                for (int i = 0; i <= Across; i++) e.Graphics.DrawLine(p, x + w * i / Across, y, x + w * i / Across, y + t);
                for (int i = 0; i <= Down; i++) e.Graphics.DrawLine(p, x, y + t * i / Down, x + w, y + t * i / Down);
            }
        };
        a.ValueChanged += delegate { box.Invalidate(); }; b.ValueChanged += delegate { box.Invalidate(); };
        int top = side + m * 2, u = Dpi.Scale(60);
        var la = new Label { Text = "가로", Bounds = new Rectangle(m, top, u, h), TextAlign = ContentAlignment.MiddleLeft };
        a.Bounds = new Rectangle(m + u, top, u, h);
        var lb = new Label { Text = "세로", Bounds = new Rectangle(m + u * 5 / 2, top, u, h), TextAlign = ContentAlignment.MiddleLeft };
        b.Bounds = new Rectangle(m + u * 7 / 2, top, u, h);
        var ok = new Button { Text = "잘라서 넣기", DialogResult = DialogResult.OK, Bounds = new Rectangle(side + m - u * 7 / 2, top + h + m, u * 2, h) };
        var no = new Button { Text = "취소", DialogResult = DialogResult.Cancel, Bounds = new Rectangle(side + m - u * 5 / 4, top + h + m, u * 5 / 4, h) };
        AcceptButton = ok; CancelButton = no;
        Controls.AddRange(new Control[] { box, la, a, lb, b, ok, no });
        Shown += delegate { Activate(); };
    }
}

static class Ask
{
    public static string Text(string label, string value)
    {
        int m = Dpi.Scale(14), w = Dpi.Scale(300), h = Dpi.Scale(28);
        using (var f = new Form { Text = Program.Title, Font = new Font("Malgun Gothic", 9f), FormBorderStyle = FormBorderStyle.FixedDialog, MaximizeBox = false, MinimizeBox = false, StartPosition = FormStartPosition.CenterScreen, TopMost = true, ClientSize = new Size(w + m * 2, h * 3 + m * 3) })
        {
            var t = new TextBox { Text = value, Bounds = new Rectangle(m, m + h, w, h) };
            var ok = new Button { Text = "확인", DialogResult = DialogResult.OK, Bounds = new Rectangle(m + w - Dpi.Scale(170), m * 2 + h * 2, Dpi.Scale(80), h) };
            var no = new Button { Text = "취소", DialogResult = DialogResult.Cancel, Bounds = new Rectangle(m + w - Dpi.Scale(80), m * 2 + h * 2, Dpi.Scale(80), h) };
            f.Controls.AddRange(new Control[] { new Label { Text = label, Bounds = new Rectangle(m, m, w, h) }, t, ok, no });
            f.AcceptButton = ok; f.CancelButton = no;
            f.Shown += delegate { f.Activate(); t.Focus(); t.SelectAll(); };
            return f.ShowDialog() == DialogResult.OK ? Store.Clean(t.Text) : "";
        }
    }
}

// ---------- 이모티콘 파일 ----------
static class Store
{
    public static readonly string Root = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "나만의 이모티콘");
    static readonly string[] Ext = { ".png", ".jpg", ".jpeg", ".gif", ".bmp" };

    static readonly string[] Basic = { "확인했습니다", "감사합니다", "넵", "수고하셨습니다", "좋아요", "화이팅", "죄송합니다", "잠시만요", "축하합니다", "최고예요", "퇴근합니다", "질문 있어요" };

    // 폴더가 없으면 만들고 기본 이모티콘을 넣음. 처음이면 true
    public static bool Prepare()
    {
        if (Directory.Exists(Root)) return false;
        try
        {
            Directory.CreateDirectory(Root);
            string from = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "기본 이모티콘");
            string to = Path.Combine(Root, "기본"); Directory.CreateDirectory(to);
            for (int i = Basic.Length - 1; i >= 0; i--)
            {
                string n = Basic[i];
                string f = Path.Combine(from, n + ".png"), t = Path.Combine(to, n + ".png");
                if (!File.Exists(f)) continue;
                File.Copy(f, t, true);
                File.SetCreationTime(t, DateTime.Now.AddMinutes(-i)); // 창에 이 순서대로 보이게
            }
        }
        catch (Exception ex) { Program.LogError(ex); }
        return true;
    }

    public static List<string> Groups()
    {
        var r = new List<string>();
        try { foreach (string d in Directory.GetDirectories(Root)) r.Add(Path.GetFileName(d)); } catch { }
        r.Sort(StringComparer.CurrentCulture);
        return r;
    }

    public static List<string> List(string tab)
    {
        var r = new List<string>();
        if (tab == "최근")
        {
            foreach (string s in Cfg.Get("recent").Split('|')) if (s != "" && File.Exists(Path.Combine(Root, s))) r.Add(Path.Combine(Root, s));
            return r;
        }
        try
        {
            var dir = new DirectoryInfo(tab == "전체" ? Root : Path.Combine(Root, tab));
            var fs = new List<FileInfo>(dir.GetFiles("*", tab == "전체" ? SearchOption.AllDirectories : SearchOption.TopDirectoryOnly));
            fs.RemoveAll(f => Array.IndexOf(Ext, f.Extension.ToLowerInvariant()) < 0);
            fs.Sort((x, y) => { int c = y.CreationTimeUtc.CompareTo(x.CreationTimeUtc); return c != 0 ? c : string.Compare(x.Name, y.Name, StringComparison.CurrentCulture); });
            foreach (var f in fs) r.Add(f.FullName);
        }
        catch (Exception ex) { Program.LogError(ex); }
        return r;
    }

    public static void Used(string file)
    {
        if (!file.StartsWith(Root)) return;
        string k = file.Substring(Root.Length + 1);
        var r = new List<string>(Cfg.Get("recent").Split('|'));
        r.Remove(k); r.Remove(""); r.Insert(0, k);
        if (r.Count > 20) r.RemoveRange(20, r.Count - 20);
        Cfg.Set("recent", string.Join("|", r.ToArray()));
    }

    public static string Clean(string s)
    {
        foreach (char c in Path.GetInvalidFileNameChars()) s = s.Replace(c.ToString(), "");
        return s.Trim().TrimEnd('.');
    }

    // 큰 그림은 512로 줄여 PNG로 저장 (투명 배경은 그대로)
    public static void Save(Bitmap src, string dir, string name)
    {
        Directory.CreateDirectory(dir);
        name = Clean(name); if (name == "") name = "이모티콘";
        string to = Path.Combine(dir, name + ".png");
        for (int i = 2; File.Exists(to); i++) to = Path.Combine(dir, name + " (" + i + ").png");
        using (var b = Pic.Fit(src, 512, Color.Transparent)) b.Save(to, ImageFormat.Png);
    }
}

static class Pic
{
    public static Bitmap Load(string file) { return Load(file, true); }
    public static Bitmap Load(string file, bool trim)
    {
        // 파일을 붙잡지 않게 메모리로 읽음
        using (var ms = new MemoryStream(File.ReadAllBytes(file))) using (var img = Image.FromStream(ms))
        {
            TurnUpright(img);
            var b = Copy(img, new Rectangle(0, 0, img.Width, img.Height));
            if (!trim) return b;
            using (b) return Trim(b);
        }
    }

    // 휴대폰 사진은 돌려진 채 저장되어 있을 수 있음
    static void TurnUpright(Image img)
    {
        if (Array.IndexOf(img.PropertyIdList, 0x112) < 0) return;
        int o = img.GetPropertyItem(0x112).Value[0];
        if (o == 3) img.RotateFlip(RotateFlipType.Rotate180FlipNone);
        else if (o == 6) img.RotateFlip(RotateFlipType.Rotate90FlipNone);
        else if (o == 8) img.RotateFlip(RotateFlipType.Rotate270FlipNone);
    }

    static Bitmap Copy(Image img, Rectangle r)
    {
        var b = new Bitmap(r.Width, r.Height, PixelFormat.Format32bppArgb);
        using (var g = Graphics.FromImage(b)) g.DrawImage(img, new Rectangle(0, 0, r.Width, r.Height), r, GraphicsUnit.Pixel);
        return b;
    }

    // 내용이 있는 부분. 투명하거나 거의 흰 가장자리는 뺌. 빈 그림이면 Empty
    static Rectangle Content(Bitmap b)
    {
        int w = b.Width, h = b.Height, x0 = w, y0 = h, x1 = -1, y1 = -1;
        var d = b.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.ReadOnly, PixelFormat.Format32bppArgb);
        var row = new int[w];
        try
        {
            for (int y = 0; y < h; y++)
            {
                Marshal.Copy(new IntPtr(d.Scan0.ToInt64() + (long)y * d.Stride), row, 0, w);
                for (int x = 0; x < w; x++)
                {
                    int c = row[x];
                    if (((c >> 24) & 255) < 16 || (((c >> 16) & 255) > 246 && ((c >> 8) & 255) > 246 && (c & 255) > 246)) continue;
                    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
                }
            }
        }
        finally { b.UnlockBits(d); }
        return x1 < 0 ? Rectangle.Empty : Rectangle.FromLTRB(x0, y0, x1 + 1, y1 + 1);
    }

    // 흰 외곽선(스티커 테두리)이 잘리지 않게 조금 남김
    public static Bitmap Trim(Bitmap b)
    {
        Rectangle r = Content(b);
        if (r.IsEmpty) r = new Rectangle(0, 0, b.Width, b.Height);
        int m = Math.Max(r.Width, r.Height) / 40 + 2;
        r.Inflate(m, m); r.Intersect(new Rectangle(0, 0, b.Width, b.Height));
        return Copy(b, r);
    }

    // 긴 쪽이 max가 되게 줄임(키우지는 않음). back이 투명이 아니면 그 색 바탕에 그림
    public static Bitmap Fit(Bitmap src, int max, Color back)
    {
        double k = Math.Min(1.0, (double)max / Math.Max(src.Width, src.Height));
        int w = Math.Max(1, (int)Math.Round(src.Width * k)), h = Math.Max(1, (int)Math.Round(src.Height * k));
        var b = new Bitmap(w, h, back.A == 0 ? PixelFormat.Format32bppArgb : PixelFormat.Format24bppRgb);
        using (var g = Graphics.FromImage(b)) using (var at = new ImageAttributes())
        {
            g.Clear(back);
            g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            at.SetWrapMode(WrapMode.TileFlipXY); // 가장자리에 검은 줄이 생기지 않게
            g.DrawImage(src, new Rectangle(0, 0, w, h), 0, 0, src.Width, src.Height, GraphicsUnit.Pixel, at);
        }
        return b;
    }

    public static List<Bitmap> Split(Bitmap b, int cols, int rows)
    {
        var r = new List<Bitmap>();
        for (int y = 0; y < rows; y++) for (int x = 0; x < cols; x++)
        {
            Rectangle c = Rectangle.FromLTRB(b.Width * x / cols, b.Height * y / rows, b.Width * (x + 1) / cols, b.Height * (y + 1) / rows);
            if (c.Width < 1 || c.Height < 1) continue;
            using (var p = Copy(b, c)) if (!Content(p).IsEmpty) r.Add(Trim(p)); // 빈 칸은 건너뜀
        }
        return r;
    }

    public static Bitmap FromClipboard()
    {
        // 브라우저에서 복사한 그림은 PNG 쪽에 투명 배경이 남아 있음
        try
        {
            var ms = Clipboard.GetData("PNG") as MemoryStream;
            if (ms != null) using (var i = Image.FromStream(ms)) using (var c = Copy(i, new Rectangle(0, 0, i.Width, i.Height))) return Trim(c);
        }
        catch { }
        using (Image i = Clipboard.GetImage())
        {
            if (i == null) return null;
            using (var c = Copy(i, new Rectangle(0, 0, i.Width, i.Height))) return Trim(c);
        }
    }
}

// 작은 그림을 뒤에서 하나씩 만들어 둠
static class Thumbs
{
    public static Action Ready;
    static readonly Dictionary<string, Bitmap> done = new Dictionary<string, Bitmap>();
    static readonly HashSet<string> asked = new HashSet<string>();
    static readonly Queue<KeyValuePair<string, int>> queue = new Queue<KeyValuePair<string, int>>();
    static bool running;

    static string Key(string f) { try { return f + "|" + File.GetLastWriteTimeUtc(f).Ticks; } catch { return f; } }

    public static Bitmap Get(string f, int box)
    {
        string k = Key(f);
        lock (queue)
        {
            Bitmap b;
            if (done.TryGetValue(k, out b)) return b;
            if (asked.Add(k))
            {
                queue.Enqueue(new KeyValuePair<string, int>(f, box));
                if (!running) { running = true; ThreadPool.QueueUserWorkItem(delegate { Work(); }); }
            }
            return null;
        }
    }

    public static bool Failed(string f) { lock (queue) return done.ContainsKey(Key(f)); }

    static void Work()
    {
        while (true)
        {
            KeyValuePair<string, int> j;
            lock (queue) { if (queue.Count == 0) { running = false; return; } j = queue.Dequeue(); }
            string k = Key(j.Key);
            Bitmap b = null;
            try { using (var s = Pic.Load(j.Key)) b = Pic.Fit(s, j.Value, Color.Transparent); } catch { }
            lock (queue) done[k] = b;
            if (Ready != null) Ready();
        }
    }
}

// ---------- 설정 ----------
static class Cfg
{
    public static readonly string Dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "MyEmoticon");
    static readonly string file = Path.Combine(Dir, "settings.txt");
    static Dictionary<string, string> map;
    static void Read()
    {
        if (map != null) return;
        map = new Dictionary<string, string>();
        try { foreach (string l in File.ReadAllLines(file)) { int i = l.IndexOf('='); if (i > 0) map[l.Substring(0, i)] = l.Substring(i + 1); } } catch { }
    }
    public static string Get(string k) { Read(); string v; return map.TryGetValue(k, out v) ? v : ""; }
    public static void Set(string k, string v)
    {
        Read(); map[k] = v;
        try
        {
            Directory.CreateDirectory(Dir);
            var l = new List<string>(); foreach (var p in map) l.Add(p.Key + "=" + p.Value);
            File.WriteAllLines(file, l.ToArray());
        }
        catch (Exception ex) { Program.LogError(ex); }
    }
}

static class AutoStart
{
    const string Run = @"Software\Microsoft\Windows\CurrentVersion\Run", Name = "MyEmoticon";
    static string Cmd { get { return "\"" + Application.ExecutablePath + "\""; } }
    public static bool On
    {
        get { try { using (var k = Registry.CurrentUser.OpenSubKey(Run)) return k != null && k.GetValue(Name) != null; } catch { return false; } }
    }
    public static void Set(bool on)
    {
        try
        {
            using (var k = Registry.CurrentUser.CreateSubKey(Run))
                if (on) k.SetValue(Name, Cmd); else k.DeleteValue(Name, false);
        }
        catch (Exception ex) { Program.LogError(ex); }
    }
    // 폴더를 옮겼으면 새 위치로
    public static void Refresh() { if (On) Set(true); }
}

static class Dpi
{
    static float k;
    public static int Scale(int n)
    {
        if (k == 0) { try { k = Native.GetDpiForSystem() / 96f; } catch { k = 1; } if (k <= 0) k = 1; }
        return (int)Math.Round(n * k);
    }
}

static class Native
{
    public delegate void WinEventProc(IntPtr hook, uint ev, IntPtr hwnd, int obj, int child, uint thread, uint time);
    [StructLayout(LayoutKind.Sequential)]
    public struct GUITHREADINFO
    {
        public int cbSize, flags;
        public IntPtr hwndActive, hwndFocus, hwndCapture, hwndMenuOwner, hwndMoveSize, hwndCaret;
        public int left, top, right, bottom;
    }
    [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
    [DllImport("user32.dll")] public static extern int GetDpiForSystem();
    [DllImport("user32.dll")] public static extern bool RegisterHotKey(IntPtr hWnd, int id, int mods, int vk);
    [DllImport("user32.dll")] public static extern bool UnregisterHotKey(IntPtr hWnd, int id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int RegisterWindowMessage(string name);
    [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hWnd, int msg, IntPtr w, IntPtr l);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr hWnd, StringBuilder sb, int max);
    [DllImport("user32.dll")] public static extern bool GetGUIThreadInfo(uint thread, ref GUITHREADINFO info);
    [DllImport("user32.dll")] public static extern bool ClientToScreen(IntPtr hWnd, ref Point p);
    [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int vk);
    [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
    [DllImport("user32.dll")] public static extern IntPtr SetWinEventHook(uint min, uint max, IntPtr mod, WinEventProc proc, uint pid, uint thread, uint flags);
    [DllImport("user32.dll")] public static extern bool UnhookWinEvent(IntPtr hook);
}
