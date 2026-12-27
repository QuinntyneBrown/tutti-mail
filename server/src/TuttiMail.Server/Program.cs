using TuttiMail.Server;

if (args is ["backup" or "restore", ..]) return Commands.Run(args, Console.Out);

ServerApp.Build(args).Run();
return 0;
