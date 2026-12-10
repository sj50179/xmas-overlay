using System;
using System.Windows;

namespace AgyXmasOverlay
{
    internal static class Program
    {
        [STAThread]
        public static void Main()
        {
            var app = new Application
            {
                ShutdownMode = ShutdownMode.OnMainWindowClose
            };
            var mainWindow = new MainWindow();
            app.MainWindow = mainWindow;
            mainWindow.Show();
            app.Run();
        }
    }
}
