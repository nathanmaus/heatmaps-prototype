"""Translate a Claude Design canvas template (.dc.html) into an Angular control-flow template.

One-off porting tool kept for reference (see README, "How this was ported"). It maps:
  <sc-if value="{{x}}">         -> @if (vm.x) {
  <sc-for list="{{l}}" as="r">  -> @for (r of vm.l; track $index) {
  <x-import ...DS.Name ...>     -> <ds-name [input]="...">
  attr="... {{x}} ..."          -> [attr.attr]="'...' + vm.x + '...'"
  onClick="{{f}}"               -> (click)="vm.f($event)"
Top-level names come from the view model (`vm`); loop variables stay local.
"""
import re
import sys

DS = {
    'Icon': 'ds-icon', 'Button': 'ds-button', 'IconButton': 'ds-icon-button', 'Badge': 'ds-badge', 'Card': 'ds-card',
    'Field': 'ds-field', 'Select': 'ds-select', 'Tabs': 'ds-tabs', 'StatCard': 'ds-stat-card', 'ChartCard': 'ds-chart-card',
    'BarChart': 'ds-bar-chart', 'FunnelChart': 'ds-funnel-chart',
}
EVENTS = {
    'onClick': 'click', 'onMouseEnter': 'mouseenter', 'onMouseLeave': 'mouseleave', 'onPointerDown': 'pointerdown',
    'onPointerMove': 'pointermove', 'onPointerUp': 'pointerup', 'onPointerLeave': 'pointerleave', 'onPointerCancel': 'pointercancel',
    'onWheel': 'wheel', 'onKeyDown': 'keydown', 'onFocus': 'focus', 'onBlur': 'blur', 'onClickCapture': 'click',
}
NUM = re.compile(r'^-?\d+(\.\d+)?$')


def camel(name):
    return re.sub(r'-([a-z])', lambda m: m.group(1).upper(), name)


class Translator:
    def __init__(self):
        self.loops = []   # loop variable names in scope
        self.stack = []   # open tag names, to close x-import / sc-* correctly

    def expr(self, path):
        path = path.strip()
        root = re.match(r'[A-Za-z_$][\w$]*', path).group(0)
        return path if root in self.loops else 'vm.' + path

    def concat(self, value):
        """'a {{x}} b' -> "'a ' + vm.x + ' b'" ; '{{x}}' -> 'vm.x'."""
        parts = re.split(r'\{\{(.*?)\}\}', value)
        if len(parts) == 3 and parts[0] == '' and parts[2] == '':
            return self.expr(parts[1])
        out = []
        for i, p in enumerate(parts):
            if i % 2:
                out.append('(' + self.expr(p) + ')')
            elif p:
                out.append("'" + p.replace('\\', '\\\\').replace("'", "\\'") + "'")
        return ' + '.join(out)

    def attrs(self, raw):
        return re.findall(r'([\w:.-]+)(?:="([^"]*)")?', raw)

    def handler(self, value):
        return self.expr(re.match(r'\{\{(.*)\}\}', value).group(1)) + '($event)'

    def tag(self, m):
        closing, name, raw = m.group(1), m.group(2), m.group(3) or ''
        if closing:
            opened = self.stack.pop() if self.stack else None
            if name in ('sc-if', 'sc-for'):
                if name == 'sc-for':
                    self.loops.pop()
                return '}'
            if name == 'x-import':
                return '</' + opened + '>'
            return '</' + name + '>'
        selfclose = raw.rstrip().endswith('/')
        attrs = self.attrs(raw.rstrip('/'))
        a = dict(attrs)
        if name == 'sc-if':
            self.stack.append('sc-if')
            return '@if (' + self.expr(a['value'][2:-2]) + ') {'
        if name == 'sc-for':
            self.stack.append('sc-for')
            lst = self.expr(a['list'][2:-2])
            self.loops.append(a['as'])
            return '@for (' + a['as'] + ' of ' + lst + '; track $index) {'
        out_name = name
        is_ds = False
        if name == 'x-import':
            comp = a['component-from-global-scope'].split('.')[-1]
            out_name = DS[comp]
            is_ds = True
        parts = []
        for k, v in attrs:
            if k in ('component-from-global-scope',) or k.startswith('hint-'):
                continue
            if v is None:
                parts.append(k)
                continue
            if k in EVENTS:
                parts.append('(' + EVENTS[k] + ')="' + self.handler(v) + '"')
                continue
            if is_ds and k.startswith('on-'):
                ev = 'valueChange' if k == 'on-change' else camel(k[3:])
                parts.append('(' + ev + ')="' + self.handler(v) + '"')
                continue
            has = '{{' in v
            if is_ds and k not in ('style', 'class', 'id', 'role'):
                prop = 'htmlFor' if k == 'html-for' else camel(k)
                if has:
                    parts.append('[' + prop + ']="' + self.concat(v).replace('"', '&quot;') + '"')
                elif NUM.match(v) or v in ('true', 'false'):
                    parts.append('[' + prop + ']="' + v + '"')
                else:
                    parts.append(prop + '="' + v + '"')
                continue
            if has:
                parts.append('[attr.' + k + ']="' + self.concat(v).replace('"', '&quot;') + '"')
            else:
                parts.append(k + '="' + v + '"')
        if not selfclose:
            self.stack.append(out_name)
        return '<' + out_name + (' ' + ' '.join(parts) if parts else '') + ('/>' if selfclose else '>')

    def text(self, s):
        return re.sub(r'\{\{(.*?)\}\}', lambda m: '{{ ' + self.expr(m.group(1)) + ' }}', s)

    def run(self, html):
        out = []
        pos = 0
        for m in re.finditer(r'<(/?)([a-zA-Z][\w-]*)((?:\s+[\w:.-]+(?:="[^"]*")?)*\s*/?)>', html):
            out.append(self.text(html[pos:m.start()]))
            out.append(self.tag(m))
            pos = m.end()
        out.append(self.text(html[pos:]))
        return ''.join(out)


def split(path):
    s = open(path).read()
    body = s[s.index('<x-dc>') + 6:s.index('</x-dc>')]
    style = ''
    if '<helmet>' in body:
        h = body[body.index('<helmet>'):body.index('</helmet>') + 9]
        style = re.sub(r'</?style>', '', h.replace('<helmet>', '').replace('</helmet>', '')).strip()
        body = body.replace(h, '')
    i = s.index('data-dc-script')
    script = s[s.index('>', i) + 1:s.index('</script>', i)]
    return body.strip(), style, script


if __name__ == '__main__':
    src, out_html = sys.argv[1], sys.argv[2]
    body, style, script = split(src)
    open(out_html, 'w').write('@let vm = view();\n' + Translator().run(body) + '\n')
    if len(sys.argv) > 3:
        open(sys.argv[3], 'w').write(style + '\n')
    if len(sys.argv) > 4:
        open(sys.argv[4], 'w').write(script)
