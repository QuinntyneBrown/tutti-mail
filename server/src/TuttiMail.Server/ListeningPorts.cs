namespace TuttiMail.Server;

/// <summary>The ports actually in use, which differ from the settings when 0 asks for any free one.</summary>
public sealed class ListeningPorts
{
    public int Https { get; set; }
    public int Smtp { get; set; }
    public int Smtp25 { get; set; }
}
