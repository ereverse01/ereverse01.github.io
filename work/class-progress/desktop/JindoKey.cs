// 수업 진도표 단축키 도우미 — 뒤에서 조용히 돌다가 Ctrl+Shift+J (또는 Ctrl+Alt+J)를 누르면
// 이미 열려 있는 진도표 창을 바로 앞으로 꺼낸다 (앞에 있으면 내림). 창이 없으면 새로 연다.
using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

// 화면에 안 보이는 '메시지 전용 창'으로 단축키만 받는다. 보통 창(Form)은 다른 프로그램이
// 모든 창에 닫기 신호를 보내면 같이 꺼져 버려서, 그런 신호가 오지 않는 이 방식을 쓴다.
class JindoKey : NativeWindow
{
    const string TITLE = "수업 진도표";
    const string EDGE = @"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe";
    const string ARGS = "--profile-directory=Default --app=https://ereverse01.github.io/work/class-progress/";
    const int HK = 1, HK2 = 2;
    static readonly string LOG = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\JindoKey\error.log");

    [STAThread]
    static void Main()
    {
        bool first;
        using (new Mutex(true, "JindoKeyHelper", out first))
        {
            if (!first) return;
            Application.ThreadException += (s, e) => Log(e.Exception);
            AppDomain.CurrentDomain.UnhandledException += (s, e) => Log(e.ExceptionObject);
            var key = new JindoKey();
            key.CreateHandle(new CreateParams { Parent = new IntPtr(-3) });   // HWND_MESSAGE
            bool a = RegisterHotKey(key.Handle, HK, 0x0002 | 0x0004 | 0x4000, (int)Keys.J);    // Ctrl+Shift+J
            bool b = RegisterHotKey(key.Handle, HK2, 0x0002 | 0x0001 | 0x4000, (int)Keys.J);   // Ctrl+Alt+J
            if (!a && !b) MessageBox.Show("진도표 단축키를 다른 프로그램이 쓰고 있어 등록하지 못했어요.", TITLE);
            Application.Run();
            GC.KeepAlive(key);
        }
    }

    protected override void WndProc(ref Message m)
    {
        if (m.Msg == 0x0312 && ((int)m.WParam == HK || (int)m.WParam == HK2))   // WM_HOTKEY
        {
            try { Toggle(); } catch (Exception ex) { Log(ex); }
        }
        base.WndProc(ref m);
    }

    static void Log(object ex)
    {
        try { System.IO.File.AppendAllText(LOG, DateTime.Now + " " + ex + "\r\n"); } catch { }
    }

    static void Toggle()
    {
        IntPtr win = FindWindowByTitle();
        if (win == IntPtr.Zero) { try { Process.Start(EDGE, ARGS); } catch { } return; }
        if (GetForegroundWindow() == win && !IsIconic(win)) { ShowWindow(win, 6); return; }   // SW_MINIMIZE
        if (IsIconic(win)) ShowWindow(win, 9);   // SW_RESTORE
        SetForegroundWindow(win);
    }

    static IntPtr FindWindowByTitle()
    {
        IntPtr found = IntPtr.Zero;
        EnumWindows((h, l) =>
        {
            if (!IsWindowVisible(h)) return true;
            var sb = new StringBuilder(256);
            GetWindowText(h, sb, sb.Capacity);
            if (sb.ToString().StartsWith(TITLE)) { found = h; return false; }
            return true;
        }, IntPtr.Zero);
        return found;
    }

    delegate bool EnumProc(IntPtr h, IntPtr l);
    [DllImport("user32.dll")] static extern bool RegisterHotKey(IntPtr hWnd, int id, int mods, int vk);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb, IntPtr l);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder sb, int max);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
}
