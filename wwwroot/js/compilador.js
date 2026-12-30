// Editor de práctica: colores, errores con ayuda y ejecución. Compila con Roslyn (CompiladorCSharp.cs).
const KEY = 'pp_codigo';
const TPL = {"basico": "using System;\nusing System.Collections.Generic;\n\nclass Program\n{\n    static void Main(string[] args)\n    {\n        Console.WriteLine(\"Hola, mundo\");\n    }\n}\n", "metodos": "using System;\nusing System.Collections.Generic;\n\nclass Program\n{\n    static void Main(string[] args)\n    {\n        Saludar(\"Ana\");\n        Console.WriteLine(Sumar(2, 3));\n    }\n\n    static void Saludar(string nombre)\n    {\n        Console.WriteLine($\"Hola, {nombre}\");\n    }\n\n    static int Sumar(int a, int b)\n    {\n        return a + b;\n    }\n}\n", "poo": "using System;\nusing System.Collections.Generic;\n\nclass Animal\n{\n    public virtual string Sonido() => \"...\";\n}\n\nclass Perro : Animal\n{\n    public override string Sonido() => \"Guau\";\n}\n\nclass Program\n{\n    static void Main(string[] args)\n    {\n        var animales = new List<Animal> { new Perro(), new Animal() };\n        foreach (var a in animales)\n            Console.WriteLine(a.Sonido());\n    }\n}\n", "vacio": ""};

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const KW = /^(if|else|for|foreach|while|do|switch|case|default|break|continue|return|new|in|static|void|public|private|protected|class|virtual|override|abstract|interface|base|this|try|catch|const|true|false|null|using)$/;
const TYPES = /^(int|long|double|float|decimal|bool|string|char|var|Console|Math|Array|Convert)$/;

export function paint(code) {
    const re = /(\/\/.*|\/\*[\s\S]*?\*\/)|(\$?"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(\b\d+(?:\.\d+)?\b)|([A-Za-z_]\w*)/g;
    let out = '', last = 0, m;
    while ((m = re.exec(code))) {
        const [t, com, str, num, id] = m;
        const cls = com ? 'c' : str ? 's' : num ? 'n' : KW.test(id) ? 'k' : TYPES.test(id) ? 't'
            : /^\s*\(/.test(code.slice(re.lastIndex)) ? 'm' : '';
        out += esc(code.slice(last, m.index)) + (cls ? `<span class="${cls}">${esc(t)}</span>` : esc(t));
        last = re.lastIndex;
    }
    return out + esc(code.slice(last)) + '\n';
}

// [códigos de error, explicación, mal, bien]
const HELP = [
    [/CS5001/, 'Todo programa necesita un punto de partida: el método Main. Tocá "Estructura básica".', '', ''],
    [/CS1002/, 'Falta un ; al final de la instrucción.', 'int x = 5', 'int x = 5;'],
    [/CS1513|CS1514|CS1026/, 'Falta cerrar o abrir una llave o un paréntesis.', 'if (x > 0 {', 'if (x > 0) {\n}'],
    [/CS0103/, 'Ese nombre no existe: declaralo o revisá cómo está escrito.', 'total = 5;', 'int total = 5;'],
    [/CS0117|CS1061/, 'Ese miembro no existe. C# distingue mayúsculas de minúsculas.', 'Console.writeline("a");', 'Console.WriteLine("a");'],
    [/CS0029|CS0266/, 'El tipo del valor no coincide con el de la variable.', 'int n = "5";', 'int n = 5;'],
    [/CS0165/, 'Usaste una variable sin darle un valor.', 'int s;\ns += 1;', 'int s = 0;\ns += 1;'],
    [/CS0122/, 'Es privado: accedé con un método o propiedad pública.', 'cuenta.saldo = 5;', 'cuenta.Depositar(5);'],
    [/CS0506|CS0115/, 'Para usar override, el método del padre tiene que ser virtual.', 'public void Sonido() { }', 'public virtual void Sonido() { }'],
    [/CS0534|CS0535/, 'Falta escribir un método que exige la clase abstracta o la interfaz.', 'class Ave : IVolador { }', 'class Ave : IVolador {\n    public void Volar() { }\n}'],
    [/CS0161/, 'Todos los caminos del método deben devolver un valor.', 'if (x > 0) return 1;', 'if (x > 0) return 1;\nreturn 0;'],
    [/IndexOutOfRange|ArgumentOutOfRange/, 'El último índice es la cantidad menos 1.', 'i <= v.Length', 'i < v.Length'],
    [/NullReference/, 'Estás usando un objeto que no fue creado.', 'Perro p = null;', 'Perro p = new Perro();'],
    [/Format/, 'El texto no es un número. Revisá la entrada.', 'int.Parse("hola")', 'int.Parse("12")'],
];

export function init(root, net) {
    const $ = s => root.querySelector(s);
    const ed = $('.cp-area textarea'), pre = $('pre'), nums = $('.cp-nums'), box = $('.cp-issues'), out = $('.cp-out');

    const sync = () => { pre.scrollTop = nums.scrollTop = ed.scrollTop; pre.scrollLeft = ed.scrollLeft; };

    function show(list) {
        const bad = new Set(list.map(i => i.line));
        nums.innerHTML = ed.value.split('\n').map((_, i) => bad.has(i + 1) ? `<b>${i + 1}</b>` : i + 1).join('\n') + '\n';
        box.innerHTML = '';
        list.forEach(issue => {
            const [, why, no, yes] = HELP.find(h => h[0].test(issue.id)) || [0, 'Leé la línea despacio y comparala con un ejemplo de la lección.', '', ''];
            const d = document.createElement('div');
            d.className = 'cp-issue';
            d.innerHTML = `<strong>⚠ ${issue.line ? 'Línea ' + issue.line + ': ' : ''}${esc(issue.id + ' ' + issue.message)}</strong><br>
                <button type="button" aria-expanded="false">💡 ¿Cómo lo arreglo?</button>
                <div class="cp-help" hidden><p>${esc(why)}</p>${no ? `<p>✗ Mal</p><pre>${esc(no)}</pre><p>✓ Bien</p><pre>${esc(yes)}</pre>` : ''}</div>`;
            const b = d.querySelector('button'), h = d.querySelector('.cp-help');
            b.onclick = () => { h.hidden = !h.hidden; b.setAttribute('aria-expanded', !h.hidden); };
            box.append(d);
        });
        sync();
    }

    let wait;
    // Reemplaza el texto sin perder el Ctrl+Z
    const insert = text => {
        ed.focus();
        if (!document.execCommand(text ? 'insertText' : 'delete', false, text)) { ed.setRangeText(text); update(); }
    };
    root.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => {
        ed.select();
        insert(TPL[b.dataset.tpl]);
        out.textContent = 'La salida aparece acá. Con Ctrl + Z recuperás lo anterior.';
    });
    function update() {
        pre.innerHTML = paint(ed.value);
        try { localStorage.setItem(KEY, ed.value); } catch { }
        show([]);
        clearTimeout(wait);
        if (ed.value.trim()) wait = setTimeout(async () => {
            const code = ed.value;
            const list = await net.invokeMethodAsync('Revisar', code);
            if (code === ed.value) show(list);
        }, 1500);
    }

    ed.oninput = update;
    ed.onscroll = sync;
    ed.onkeydown = e => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); $('.cp-run').click(); }
        else if (e.key === 'Enter') {
            e.preventDefault();
            const line = ed.value.slice(0, ed.selectionStart).split('\n').pop();
            insert('\n' + line.match(/^ */)[0] + (line.trimEnd().endsWith('{') ? '    ' : ''));
        }
        else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); insert('    '); }
    };

    const ask = $('.cp-ask'), field = $('.cp-in');
    let program = '', inputs = [], seed = 0, busy = false;

    // Se vuelve a ejecutar con los datos ya ingresados hasta que no falte ninguno
    async function execute() {
        if (busy) return;
        busy = true;
        try {
            const r = await net.invokeMethodAsync('Ejecutar', program, inputs, seed);
            show(r.issues);
            ask.hidden = !r.pideDato;
            out.textContent = r.text || (r.issues.length ? 'Revisá el error marcado.' : r.pideDato ? '' : 'Terminó sin mostrar nada.');
            out.scrollTop = out.scrollHeight;
            if (r.pideDato) field.focus();
        } catch (e) {
            ask.hidden = true;
            out.textContent = 'No se pudo ejecutar: ' + e.message;
        }
        busy = false;
    }

    $('.cp-run').onclick = () => {
        clearTimeout(wait);
        if (!ed.value.trim()) { out.textContent = 'Escribí código o elegí una estructura.'; return; }
        program = ed.value;
        inputs = [];
        seed = Math.floor(Math.random() * 1e9);
        ask.hidden = true;
        out.textContent = 'Compilando… la primera vez puede tardar.';
        execute();
    };

    const send = () => {
        if (busy) return;
        inputs.push(field.value);
        field.value = '';
        execute();
    };
    $('.cp-send').onclick = send;
    field.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };

    let saved;
    try { saved = localStorage.getItem(KEY); } catch { }
    ed.value = saved ?? TPL.basico;
    update();
}
