using System;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Interop;
using System.Windows.Media;

namespace AgyXmasOverlay
{
    internal sealed class UnlockCornerWindow : Window
    {
        public event Action? UnlockRequested;

        public UnlockCornerWindow()
        {
            Width = 28;
            Height = 28;
            WindowStyle = WindowStyle.None;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            Topmost = true;
            ShowInTaskbar = false;
            ShowActivated = false;
            ResizeMode = ResizeMode.NoResize;
            Opacity = 0.48;
            Cursor = Cursors.Hand;
            ToolTip = "클릭해서 잠금 해제 (또는 우클릭 / Ctrl+Alt+X)";

            var badge = new Border
            {
                Width = 26,
                Height = 26,
                CornerRadius = new CornerRadius(13),
                Background = new SolidColorBrush(Color.FromArgb(215, 24, 31, 46)),
                BorderBrush = new SolidColorBrush(Color.FromArgb(145, 226, 232, 240)),
                BorderThickness = new Thickness(1.2),
                Child = new TextBlock
                {
                    Text = "🔓",
                    FontSize = 12,
                    Foreground = Brushes.White,
                    HorizontalAlignment = HorizontalAlignment.Center,
                    VerticalAlignment = VerticalAlignment.Center,
                }
            };

            Content = badge;

            MouseEnter += (_, _) => Opacity = 1.0;
            MouseLeave += (_, _) => Opacity = 0.48;
            MouseLeftButtonUp += (_, _) => UnlockRequested?.Invoke();
            MouseRightButtonUp += (_, _) => UnlockRequested?.Invoke();

            SourceInitialized += (_, _) =>
            {
                IntPtr hwnd = new WindowInteropHelper(this).Handle;
                int exStyle = NativeMethods.GetWindowLongPtr(hwnd, NativeMethods.GWL_EXSTYLE).ToInt32();
                exStyle |= NativeMethods.WS_EX_TOOLWINDOW | NativeMethods.WS_EX_NOACTIVATE;
                NativeMethods.SetWindowLongPtr(hwnd, NativeMethods.GWL_EXSTYLE, new IntPtr(exStyle));
            };
        }
    }
}
