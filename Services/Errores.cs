using System.Text.Json;
using Microsoft.JSInterop;
using ProgramaPaso.Domain;

namespace ProgramaPaso.Services;

public record ErrorItem(string Prompt, string Code, string Answer, string Explanation, DateTime Due, int Step);

// Errores guardados en este navegador. Vuelven al día siguiente y a la semana.
public static class Errores
{
    private const string Key = "pp_errores";

    public static async Task<List<ErrorItem>> Leer(IJSRuntime js)
    {
        try
        {
            var json = await js.InvokeAsync<string?>("localStorage.getItem", Key);
            return JsonSerializer.Deserialize<List<ErrorItem>>(json ?? "[]") ?? new();
        }
        catch { return new(); }
    }

    public static async Task Escribir(IJSRuntime js, List<ErrorItem> items)
    {
        try { await js.InvokeVoidAsync("localStorage.setItem", Key, JsonSerializer.Serialize(items)); }
        catch { }
    }

    public static async Task Guardar(IJSRuntime js, Question q)
    {
        var items = await Leer(js);
        var prompt = q.Type == "code" ? q.Statement : q.Prompt;
        var code = q.Type == "bug" ? q.NumberedCode : q.Type == "order" ? "" : q.Code;
        items.RemoveAll(i => i.Prompt == prompt && i.Code == code);
        items.Add(new(prompt, code, q.CorrectText, q.Explanation, DateTime.Today.AddDays(1), 0));
        await Escribir(js, items);
    }
}
