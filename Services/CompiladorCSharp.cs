using System.Reflection;
using System.Reflection.Metadata;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;
using Microsoft.CodeAnalysis.CSharp.Syntax;

namespace ProgramaPaso.Services;

public record Aviso(string Id, int Line, string Message);
public record Resultado(string Text, List<Aviso> Issues, bool PideDato = false);

public static class CompiladorCSharp
{
    private static List<MetadataReference>? _refs;

    private const string Usings = "global using System; global using System.Collections.Generic; global using System.Linq;";
    private const string Ayuda = """
        static class __PP
        {
            public static string[] Entrada = new string[0];
            public static System.Action Pedir;
            public static bool Falta;
            static int i, n;
            public static string? Leer()
            {
                if (i < Entrada.Length)
                {
                    System.Console.WriteLine(Entrada[i]);
                    return Entrada[i++];
                }
                if (!Falta) { Falta = true; Pedir(); }
                throw new System.Exception("Falta un dato");
            }
            public static void Paso()
            {
                if (Falta) throw new System.Exception("Falta un dato");
                if (++n > 1000000) throw new System.Exception("Demasiadas repeticiones: ¿bucle infinito?");
            }
        }
        """;

    private static unsafe List<MetadataReference> Referencias()
    {
        if (_refs is not null) return _refs;
        _ = new[] { typeof(object), typeof(Console), typeof(Enumerable), typeof(Stack<int>) };
        var list = new List<MetadataReference>();
        foreach (var a in AppDomain.CurrentDomain.GetAssemblies().Append(Assembly.Load("System.Runtime")).Distinct())
        {
            if (!a.IsDynamic && a.TryGetRawMetadata(out byte* blob, out int length))
                list.Add(AssemblyMetadata.Create(ModuleMetadata.CreateFromMetadata((IntPtr)blob, length)).GetReference());
        }
        return _refs = list;
    }

    private static CSharpCompilation Compilar(SyntaxTree code) => CSharpCompilation.Create(
        "Alumno" + Guid.NewGuid().ToString("N"),
        new[] { code, CSharpSyntaxTree.ParseText(Usings), CSharpSyntaxTree.ParseText(Ayuda) },
        Referencias(),
        new CSharpCompilationOptions(OutputKind.ConsoleApplication, concurrentBuild: false,
            nullableContextOptions: NullableContextOptions.Disable));

    private static List<Aviso> Errores(IEnumerable<Diagnostic> d) => d
        .Where(x => x.Severity == DiagnosticSeverity.Error)
        .Take(5)
        .Select(x => new Aviso(x.Id, x.Location.GetLineSpan().StartLinePosition.Line + 1, x.GetMessage()))
        .ToList();

    public static List<Aviso> Revisar(string code)
        => Errores(Compilar(CSharpSyntaxTree.ParseText(code)).GetDiagnostics());

    public static Resultado Ejecutar(string code, string[] entradas, int semilla)
    {
        var tree = CSharpSyntaxTree.ParseText(code);
        var issues = Errores(Compilar(tree).GetDiagnostics());
        if (issues.Count > 0) return new("", issues);

        var safe = CSharpSyntaxTree.Create((CSharpSyntaxNode)new Protector(semilla).Visit(tree.GetRoot()));
        using var ms = new MemoryStream();
        var emit = Compilar(safe).Emit(ms);
        if (!emit.Success) return new("", Errores(emit.Diagnostics));

        var asm = Assembly.Load(ms.ToArray());
        var salida = new StringWriter();
        var corte = 0;
        var ayuda = asm.GetType("__PP")!;
        ayuda.GetField("Entrada")!.SetValue(null, entradas);
        ayuda.GetField("Pedir")!.SetValue(null, (Action)(() => corte = salida.GetStringBuilder().Length));
        var anterior = Console.Out;
        Console.SetOut(salida);
        issues = new();
        try
        {
            var main = asm.EntryPoint!;
            main.Invoke(null, main.GetParameters().Length == 0 ? null : new object[] { Array.Empty<string>() });
        }
        catch (TargetInvocationException ex)
        {
            var e = ex.InnerException!;
            issues.Add(new(e.GetType().Name, 0, e.Message));
        }
        finally { Console.SetOut(anterior); }

        var text = salida.ToString();
        if ((bool)ayuda.GetField("Falta")!.GetValue(null)!) return new(text[..corte], new(), true);
        return new(text.Length > 10000 ? text[..10000] + "…" : text, issues);
    }

    // Cuenta las repeticiones (evita que un bucle infinito cuelgue la página) y redirige ReadLine
    private class Protector(int semilla) : CSharpSyntaxRewriter
    {
        // Misma semilla en cada reejecución: los números al azar no cambian al ingresar un dato
        public override SyntaxNode? VisitObjectCreationExpression(ObjectCreationExpressionSyntax node)
            => node.Type.ToString() is "Random" or "System.Random" && node.ArgumentList?.Arguments.Count == 0
                ? SyntaxFactory.ParseExpression($"new System.Random({semilla})").WithTriviaFrom(node)
                : base.VisitObjectCreationExpression(node);

        private static StatementSyntax Guardia(StatementSyntax s)
            => SyntaxFactory.Block(SyntaxFactory.ParseStatement("global::__PP.Paso();"), s);

        public override SyntaxNode? VisitForStatement(ForStatementSyntax node)
        {
            var n = (ForStatementSyntax)base.VisitForStatement(node)!;
            return n.WithStatement(Guardia(n.Statement));
        }

        public override SyntaxNode? VisitWhileStatement(WhileStatementSyntax node)
        {
            var n = (WhileStatementSyntax)base.VisitWhileStatement(node)!;
            return n.WithStatement(Guardia(n.Statement));
        }

        public override SyntaxNode? VisitDoStatement(DoStatementSyntax node)
        {
            var n = (DoStatementSyntax)base.VisitDoStatement(node)!;
            return n.WithStatement(Guardia(n.Statement));
        }

        public override SyntaxNode? VisitInvocationExpression(InvocationExpressionSyntax node)
            => node.Expression.ToString() is "Console.ReadLine" or "System.Console.ReadLine"
                ? SyntaxFactory.ParseExpression("global::__PP.Leer()").WithTriviaFrom(node)
                : base.VisitInvocationExpression(node);
    }
}
