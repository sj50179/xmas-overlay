using System;
using System.IO;
using System.Text.Json;

namespace AgyXmasOverlay
{
    internal sealed class OverlaySettings
    {
        public double Left { get; set; } = double.NaN;
        public double Top { get; set; } = double.NaN;
        public double Width { get; set; } = 760;
        public double Height { get; set; } = 172;
        public bool OnlyWhenAntigravityActive { get; set; } = false;

        private static string GetSettingsPath()
        {
            string dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.ApplicationData),
                "AgyXmasOverlay"
            );
            return Path.Combine(dir, "window.json");
        }

        public static OverlaySettings Load()
        {
            try
            {
                string path = GetSettingsPath();
                if (!File.Exists(path))
                {
                    return new OverlaySettings();
                }
                string json = File.ReadAllText(path);
                return JsonSerializer.Deserialize<OverlaySettings>(json) ?? new OverlaySettings();
            }
            catch
            {
                return new OverlaySettings();
            }
        }

        public void Save()
        {
            try
            {
                string path = GetSettingsPath();
                string? dir = Path.GetDirectoryName(path);
                if (!string.IsNullOrEmpty(dir))
                {
                    Directory.CreateDirectory(dir);
                }
                string json = JsonSerializer.Serialize(this, new JsonSerializerOptions { WriteIndented = true });
                File.WriteAllText(path, json);
            }
            catch
            {
                // Ignore persistence write errors
            }
        }
    }
}
