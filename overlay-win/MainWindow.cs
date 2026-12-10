using System;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text.Json;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Interop;
using System.Windows.Threading;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.Wpf;
using Forms = System.Windows.Forms;
using Drawing = System.Drawing;

namespace AgyXmasOverlay
{
    internal sealed class MainWindow : Window
    {
        private const int HotKeyId = 1;

        private readonly WebView2 _webView;
        private readonly UnlockCornerWindow _unlockWindow;
        private readonly OverlaySettings _settings;
        private readonly DispatcherTimer _rightClickPollTimer;
        private readonly DispatcherTimer _foregroundTimer;

        private Forms.NotifyIcon? _trayIcon;
        private Drawing.Icon? _appIcon;
        private IntPtr _hwnd;
        private HwndSource? _hwndSource;

        private bool _isLocked;
        private bool _isHiddenByUser;
        private bool _wasRightButtonDown;
        private bool _wasLeftButtonDown;
        private bool _webReady;
        private string _snowIntensity = "normal";
        private string _timeOfDay = "night";
        private bool _showTree = true;

        public MainWindow()
        {
            _settings = OverlaySettings.Load();

            Title = "XmasOverlay";
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = System.Windows.Media.Brushes.Transparent;
            Topmost = true;
            ShowInTaskbar = false;
            ResizeMode = ResizeMode.NoResize;

            ApplyInitialBounds();

            _webView = new WebView2
            {
                DefaultBackgroundColor = Drawing.Color.Transparent
            };
            Content = _webView;

            _unlockWindow = new UnlockCornerWindow();
            _unlockWindow.UnlockRequested += () => SetLocked(false);

            _rightClickPollTimer = new DispatcherTimer
            {
                Interval = TimeSpan.FromMilliseconds(40)
            };
            _rightClickPollTimer.Tick += OnRightClickPollTick;

            _foregroundTimer = new DispatcherTimer
            {
                Interval = TimeSpan.FromMilliseconds(350)
            };
            _foregroundTimer.Tick += (_, _) => UpdateVisibility();

            SourceInitialized += OnSourceInitialized;
            Loaded += OnLoaded;
            LocationChanged += (_, _) => SyncUnlockCornerPosition();
            SizeChanged += (_, _) => SyncUnlockCornerPosition();
            Closing += OnClosing;
        }

        private void ApplyInitialBounds()
        {
            var area = SystemParameters.WorkArea;
            double width = _settings.Width >= 360 ? Math.Min(area.Width, _settings.Width) : Math.Min(760, area.Width * 0.5);
            double height = _settings.Height >= 110 ? Math.Min(area.Height * 0.65, _settings.Height) : 172;
            double left = !double.IsNaN(_settings.Left) ? _settings.Left : area.Left + (area.Width - width) * 0.5;
            double top = !double.IsNaN(_settings.Top) ? _settings.Top : area.Bottom - height - 120;

            Left = Math.Max(area.Left, Math.Min(left, area.Right - width));
            Top = Math.Max(area.Top, Math.Min(top, area.Bottom - height));
            Width = width;
            Height = height;
        }

        private void OnSourceInitialized(object? sender, EventArgs e)
        {
            _hwnd = new WindowInteropHelper(this).Handle;
            int exStyle = NativeMethods.GetWindowLongPtr(_hwnd, NativeMethods.GWL_EXSTYLE).ToInt32();
            exStyle |= NativeMethods.WS_EX_TOOLWINDOW;
            NativeMethods.SetWindowLongPtr(_hwnd, NativeMethods.GWL_EXSTYLE, new IntPtr(exStyle));

            _hwndSource = HwndSource.FromHwnd(_hwnd);
            _hwndSource?.AddHook(WndProc);

            NativeMethods.RegisterHotKey(_hwnd, HotKeyId, NativeMethods.MOD_ALT | NativeMethods.MOD_CONTROL, NativeMethods.VK_X);
        }

        private async void OnLoaded(object sender, RoutedEventArgs e)
        {
            SetupTrayIcon();
            _foregroundTimer.Start();
            await InitializeWebViewAsync();
            UpdateVisibility();
        }

        private async Task InitializeWebViewAsync()
        {
            try
            {
                string userDataDir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "AgyXmasOverlay",
                    "WebView2"
                );
                var envOptions = new CoreWebView2EnvironmentOptions("--autoplay-policy=no-user-gesture-required");
                var env = await CoreWebView2Environment.CreateAsync(null, userDataDir, envOptions);
                await _webView.EnsureCoreWebView2Async(env);

                _webView.CoreWebView2.Settings.AreDefaultContextMenusEnabled = false;
                _webView.CoreWebView2.Settings.AreDevToolsEnabled = false;
                _webView.CoreWebView2.Settings.IsStatusBarEnabled = false;

                await _webView.CoreWebView2.AddScriptToExecuteOnDocumentCreatedAsync(
                    "window.__AGY_XMAS_OVERLAY__ = true; window.__AGY_XMAS_EDIT_MODE__ = true; window.__AGY_XMAS_PLATFORM__ = 'win';"
                );

                _webView.CoreWebView2.WebMessageReceived += OnWebMessageReceived;
                _webView.NavigationCompleted += async (_, _) =>
                {
                    _webReady = true;
                    string flag = _isLocked ? "false" : "true";
                    await ExecuteJsAsync($"window.__agyXmasOverlay?.setEditMode({flag});");
                };

                string html = LoadEmbeddedHtml();
                _webView.NavigateToString(html);
            }
            catch (Exception ex)
            {
                System.Windows.MessageBox.Show(
                    $"WebView2 초기화에 실패했습니다. Microsoft Edge WebView2 런타임이 설치되어 있는지 확인해 주세요.\n\n{ex.Message}",
                    "Agy Xmas Overlay",
                    MessageBoxButton.OK,
                    MessageBoxImage.Error
                );
                Close();
            }
        }

        private static string LoadEmbeddedHtml()
        {
            var asm = Assembly.GetExecutingAssembly();
            using Stream? stream = asm.GetManifestResourceStream("AgyXmasOverlay.Assets.snow-village.html");
            if (stream != null)
            {
                using var reader = new StreamReader(stream);
                return reader.ReadToEnd();
            }

            string diskFallback = Path.Combine(AppContext.BaseDirectory, "Assets", "snow-village.html");
            if (File.Exists(diskFallback))
            {
                return File.ReadAllText(diskFallback);
            }

            throw new FileNotFoundException("Embedded snow-village.html resource not found.");
        }

        private Drawing.Icon LoadEmbeddedIcon()
        {
            try
            {
                var asm = Assembly.GetExecutingAssembly();
                using Stream? stream = asm.GetManifestResourceStream("AgyXmasOverlay.Assets.AppIcon.ico");
                if (stream != null)
                {
                    return new Drawing.Icon(stream);
                }
            }
            catch
            {
                // Fallback to system icon
            }
            return Drawing.SystemIcons.Application;
        }

        private void SetupTrayIcon()
        {
            _appIcon = LoadEmbeddedIcon();
            Icon = ConvertIconToImageSource(_appIcon);

            _trayIcon = new Forms.NotifyIcon
            {
                Icon = _appIcon,
                Text = "XmasOverlay (우클릭 / Ctrl+Alt+X)",
                Visible = true,
                ContextMenuStrip = BuildContextMenu()
            };
            _trayIcon.MouseClick += (_, args) =>
            {
                if (args.Button == Forms.MouseButtons.Left)
                {
                    ToggleLockMode();
                }
            };
        }

        private static System.Windows.Media.ImageSource? ConvertIconToImageSource(Drawing.Icon icon)
        {
            try
            {
                return Imaging.CreateBitmapSourceFromHIcon(
                    icon.Handle,
                    Int32Rect.Empty,
                    System.Windows.Media.Imaging.BitmapSizeOptions.FromEmptyOptions()
                );
            }
            catch
            {
                return null;
            }
        }

        private Forms.ContextMenuStrip BuildContextMenu()
        {
            var menu = new Forms.ContextMenuStrip();

            var lockItem = new Forms.ToolStripMenuItem(
                _isLocked
                    ? "✋ 위치 이동·편집 모드 [우클릭 / Ctrl+Alt+X]"
                    : "🔒 잠금 모드 (클릭 투과) [우클릭 해제 / Ctrl+Alt+X]"
            );
            lockItem.Click += (_, _) => ToggleLockMode();
            menu.Items.Add(lockItem);

            var visItem = new Forms.ToolStripMenuItem(_isHiddenByUser ? "👁️ 오버레이 보이기" : "👁️ 오버레이 숨기기");
            visItem.Click += (_, _) => ToggleHidden();
            menu.Items.Add(visItem);

            var agOnlyItem = new Forms.ToolStripMenuItem("🎯 Antigravity 활성 시에만 표시")
            {
                Checked = _settings.OnlyWhenAntigravityActive
            };
            agOnlyItem.Click += (_, _) => ToggleAntigravityOnly();
            menu.Items.Add(agOnlyItem);

            menu.Items.Add(new Forms.ToolStripSeparator());

            var events = new (string Label, string EventKey)[]
            {
                ("⛄ 눈사람 만들기", "snowman"),
                ("❄️ 눈싸움 시작", "snowball_fight"),
                ("🛷 썰매 출발", "sled"),
                ("🐶 강아지 뛰놀기", "dog_zoomies")
            };
            foreach (var (label, ev) in events)
            {
                var item = new Forms.ToolStripMenuItem(label);
                item.Click += (_, _) => _ = ExecuteJsAsync($"window.__agyXmasOverlay?.triggerEvent('{ev}');");
                menu.Items.Add(item);
            }

            menu.Items.Add(new Forms.ToolStripSeparator());

            var snowOptions = new (string Label, string Level)[]
            {
                ("🌨️ 잔잔한 눈", "light"),
                ("🌨️ 보통 눈", "normal"),
                ("🌨️ 폭설", "blizzard")
            };
            foreach (var (label, level) in snowOptions)
            {
                var item = new Forms.ToolStripMenuItem(label)
                {
                    Checked = _snowIntensity == level
                };
                item.Click += (_, _) =>
                {
                    _snowIntensity = level;
                    _ = ExecuteJsAsync($"window.__agyXmasOverlay?.setSnowIntensity('{level}');");
                    RefreshTrayMenu();
                };
                menu.Items.Add(item);
            }

            var timeItem = new Forms.ToolStripMenuItem(_timeOfDay == "day" ? "🌙 밤 모드로 전환" : "☀️ 낮 모드로 전환");
            timeItem.Click += (_, _) => _ = ExecuteJsAsync("window.__agyXmasOverlay?.toggleTimeOfDay();");
            menu.Items.Add(timeItem);

            var treeItem = new Forms.ToolStripMenuItem("🎄 크리스마스 트리 표시")
            {
                Checked = _showTree
            };
            treeItem.Click += (_, _) => _ = ExecuteJsAsync("window.__agyXmasOverlay?.toggleTree();");
            menu.Items.Add(treeItem);

            menu.Items.Add(new Forms.ToolStripSeparator());

            var fullWidthItem = new Forms.ToolStripMenuItem("↔️ 화면 최대 너비로 맞추기");
            fullWidthItem.Click += (_, _) => ExpandToFullWidth();
            menu.Items.Add(fullWidthItem);

            var resetItem = new Forms.ToolStripMenuItem("📐 기본 위치/크기로 초기화");
            resetItem.Click += (_, _) => ResetFrame();
            menu.Items.Add(resetItem);

            var quitItem = new Forms.ToolStripMenuItem("종료");
            quitItem.Click += (_, _) => Close();
            menu.Items.Add(quitItem);

            return menu;
        }

        private void RefreshTrayMenu()
        {
            if (_trayIcon == null) return;
            var old = _trayIcon.ContextMenuStrip;
            _trayIcon.ContextMenuStrip = BuildContextMenu();
            old?.Dispose();
        }

        private void OnWebMessageReceived(object? sender, CoreWebView2WebMessageReceivedEventArgs e)
        {
            try
            {
                using var doc = JsonDocument.Parse(e.WebMessageAsJson);
                var root = doc.RootElement;
                if (!root.TryGetProperty("action", out var actionProp)) return;
                string? action = actionProp.GetString();

                switch (action)
                {
                    case "lock":
                        SetLocked(true);
                        break;
                    case "quit":
                        Close();
                        break;
                    case "startDrag":
                        if (!_isLocked && _hwnd != IntPtr.Zero)
                        {
                            NativeMethods.ReleaseCapture();
                            NativeMethods.SendMessage(_hwnd, NativeMethods.WM_NCLBUTTONDOWN, NativeMethods.HTCAPTION, 0);
                            SaveBounds();
                        }
                        break;
                    case "startResize":
                        if (!_isLocked && _hwnd != IntPtr.Zero)
                        {
                            NativeMethods.ReleaseCapture();
                            NativeMethods.SendMessage(_hwnd, NativeMethods.WM_NCLBUTTONDOWN, NativeMethods.HTBOTTOMRIGHT, 0);
                            SaveBounds();
                        }
                        break;
                    case "contextMenu":
                        if (!_isLocked)
                        {
                            var popup = BuildContextMenu();
                            popup.Closed += (_, _) => popup.Dispose();
                            popup.Show(Forms.Cursor.Position);
                        }
                        break;
                    case "stateChanged":
                        if (root.TryGetProperty("state", out var stateEl) && stateEl.ValueKind == JsonValueKind.Object)
                        {
                            if (stateEl.TryGetProperty("snowIntensity", out var sn) && sn.GetString() is string sVal)
                            {
                                _snowIntensity = sVal;
                            }
                            if (stateEl.TryGetProperty("timeOfDay", out var td) && td.GetString() is string tVal)
                            {
                                _timeOfDay = tVal;
                            }
                            if (stateEl.TryGetProperty("showTree", out var st) && (st.ValueKind == JsonValueKind.True || st.ValueKind == JsonValueKind.False))
                            {
                                _showTree = st.GetBoolean();
                            }
                            RefreshTrayMenu();
                        }
                        break;
                }
            }
            catch
            {
                // Ignore malformed messages
            }
        }

        private async Task ExecuteJsAsync(string script)
        {
            if (!_webReady || _webView.CoreWebView2 == null) return;
            try
            {
                await _webView.CoreWebView2.ExecuteScriptAsync(script);
            }
            catch
            {
                // Ignore script execution errors during teardown
            }
        }

        private void SaveBounds()
        {
            _settings.Left = Left;
            _settings.Top = Top;
            _settings.Width = Width;
            _settings.Height = Height;
            _settings.Save();
            SyncUnlockCornerPosition();
        }

        private void SetLocked(bool locked)
        {
            _isLocked = locked;
            if (_hwnd != IntPtr.Zero)
            {
                int exStyle = NativeMethods.GetWindowLongPtr(_hwnd, NativeMethods.GWL_EXSTYLE).ToInt32();
                if (locked)
                {
                    exStyle |= NativeMethods.WS_EX_TRANSPARENT | NativeMethods.WS_EX_NOACTIVATE;
                }
                else
                {
                    exStyle &= ~(NativeMethods.WS_EX_TRANSPARENT | NativeMethods.WS_EX_NOACTIVATE);
                }
                NativeMethods.SetWindowLongPtr(_hwnd, NativeMethods.GWL_EXSTYLE, new IntPtr(exStyle));
            }

            string flag = locked ? "false" : "true";
            _ = ExecuteJsAsync($"window.__agyXmasOverlay?.setEditMode({flag});");

            _wasRightButtonDown = false;
            _wasLeftButtonDown = false;
            if (locked)
            {
                _rightClickPollTimer.Start();
            }
            else
            {
                _rightClickPollTimer.Stop();
            }

            SyncUnlockCornerPosition();
            RefreshTrayMenu();
        }

        private void ToggleLockMode()
        {
            if (_isHiddenByUser)
            {
                _isHiddenByUser = false;
                UpdateVisibility();
            }
            SetLocked(!_isLocked);
        }

        private void ToggleHidden()
        {
            _isHiddenByUser = !_isHiddenByUser;
            UpdateVisibility();
            RefreshTrayMenu();
        }

        private void ToggleAntigravityOnly()
        {
            _settings.OnlyWhenAntigravityActive = !_settings.OnlyWhenAntigravityActive;
            _settings.Save();
            UpdateVisibility();
            RefreshTrayMenu();
        }

        private void ExpandToFullWidth()
        {
            var screen = Forms.Screen.FromHandle(_hwnd != IntPtr.Zero ? _hwnd : IntPtr.Zero);
            var source = PresentationSource.FromVisual(this);
            double scaleX = source?.CompositionTarget?.TransformToDevice.M11 ?? 1.0;

            Left = screen.WorkingArea.Left / scaleX;
            Width = screen.WorkingArea.Width / scaleX;
            SaveBounds();

            if (_isHiddenByUser)
            {
                _isHiddenByUser = false;
                UpdateVisibility();
            }
        }

        private void ResetFrame()
        {
            var area = SystemParameters.WorkArea;
            double width = Math.Min(760, area.Width * 0.5);
            double height = 172;
            Left = area.Left + (area.Width - width) * 0.5;
            Top = area.Bottom - height - 120;
            Width = width;
            Height = height;
            SaveBounds();

            if (_isHiddenByUser)
            {
                _isHiddenByUser = false;
                UpdateVisibility();
            }
            SetLocked(false);
        }

        private static bool IsAntigravityForeground()
        {
            IntPtr fg = NativeMethods.GetForegroundWindow();
            if (fg == IntPtr.Zero) return false;
            NativeMethods.GetWindowThreadProcessId(fg, out uint pid);
            if (pid == 0) return false;
            try
            {
                using var proc = Process.GetProcessById((int)pid);
                string name = proc.ProcessName.ToLowerInvariant();
                return name.Contains("antigravity");
            }
            catch
            {
                return false;
            }
        }

        private bool ShouldShowOverlay()
        {
            if (_isHiddenByUser) return false;
            if (_settings.OnlyWhenAntigravityActive && !IsAntigravityForeground()) return false;
            return true;
        }

        private void UpdateVisibility()
        {
            if (ShouldShowOverlay())
            {
                if (!IsVisible) Show();
            }
            else
            {
                if (IsVisible) Hide();
            }
            SyncUnlockCornerPosition();
        }

        private void SyncUnlockCornerPosition()
        {
            if (!_isLocked || !ShouldShowOverlay())
            {
                if (_unlockWindow.IsVisible) _unlockWindow.Hide();
                return;
            }

            _unlockWindow.Left = Left + Width - 30;
            _unlockWindow.Top = Top + Height - 32;
            if (!_unlockWindow.IsVisible) _unlockWindow.Show();
        }

        private void OnRightClickPollTick(object? sender, EventArgs e)
        {
            if (!_isLocked || !ShouldShowOverlay() || _hwnd == IntPtr.Zero)
            {
                _wasRightButtonDown = false;
                _wasLeftButtonDown = false;
                return;
            }

            bool isRightDown = (NativeMethods.GetAsyncKeyState(NativeMethods.VK_RBUTTON) & 0x8000) != 0;
            if (isRightDown && !_wasRightButtonDown)
            {
                if (NativeMethods.GetCursorPos(out var pt) && NativeMethods.GetWindowRect(_hwnd, out var rect))
                {
                    if (pt.X >= rect.Left - 10 && pt.X <= rect.Right + 10 &&
                        pt.Y >= rect.Top - 10 && pt.Y <= rect.Bottom + 10)
                    {
                        SetLocked(false);
                        Activate();
                    }
                }
            }
            _wasRightButtonDown = isRightDown;

            bool isLeftDown = (NativeMethods.GetAsyncKeyState(NativeMethods.VK_LBUTTON) & 0x8000) != 0;
            if (isLeftDown && !_wasLeftButtonDown)
            {
                if (NativeMethods.GetCursorPos(out var pt) && NativeMethods.GetWindowRect(_hwnd, out var rect))
                {
                    int w = rect.Right - rect.Left;
                    int h = rect.Bottom - rect.Top;
                    if (w > 0 && h > 0 &&
                        pt.X >= rect.Left && pt.X <= rect.Right &&
                        pt.Y >= rect.Top && pt.Y <= rect.Bottom)
                    {
                        double xRatio = (double)(pt.X - rect.Left) / w;
                        double yRatio = (double)(pt.Y - rect.Top) / h;
                        string call = string.Format(
                            CultureInfo.InvariantCulture,
                            "window.__agyXmasOverlay?.handleGlobalClick({0:F4}, {1:F4});",
                            xRatio,
                            yRatio
                        );
                        _ = ExecuteJsAsync(call);
                    }
                }
            }
            _wasLeftButtonDown = isLeftDown;
        }

        private IntPtr WndProc(IntPtr hwnd, int msg, IntPtr wParam, IntPtr lParam, ref bool handled)
        {
            if (msg == NativeMethods.WM_HOTKEY && wParam.ToInt32() == HotKeyId)
            {
                ToggleLockMode();
                handled = true;
                return IntPtr.Zero;
            }

            if (msg == NativeMethods.WM_GETMINMAXINFO)
            {
                var info = Marshal.PtrToStructure<NativeMethods.MINMAXINFO>(lParam);
                var screen = Forms.Screen.FromHandle(hwnd);
                var source = PresentationSource.FromVisual(this);
                double scaleX = source?.CompositionTarget?.TransformToDevice.M11 ?? 1.0;
                double scaleY = source?.CompositionTarget?.TransformToDevice.M22 ?? 1.0;

                info.ptMinTrackSize.X = (int)Math.Round(360 * scaleX);
                info.ptMinTrackSize.Y = (int)Math.Round(110 * scaleY);
                info.ptMaxTrackSize.X = screen.WorkingArea.Width;
                info.ptMaxTrackSize.Y = (int)Math.Round(screen.WorkingArea.Height * 0.65);

                Marshal.StructureToPtr(info, lParam, true);
                handled = true;
                return IntPtr.Zero;
            }

            return IntPtr.Zero;
        }

        private void OnClosing(object? sender, System.ComponentModel.CancelEventArgs e)
        {
            _rightClickPollTimer.Stop();
            _foregroundTimer.Stop();

            if (_hwnd != IntPtr.Zero)
            {
                NativeMethods.UnregisterHotKey(_hwnd, HotKeyId);
            }
            _hwndSource?.RemoveHook(WndProc);

            _unlockWindow.Close();

            if (_trayIcon != null)
            {
                _trayIcon.Visible = false;
                _trayIcon.ContextMenuStrip?.Dispose();
                _trayIcon.Dispose();
                _trayIcon = null;
            }
            _appIcon?.Dispose();
            _appIcon = null;
        }
    }
}
