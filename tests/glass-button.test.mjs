import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';
import React from 'react';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);

// Compila GlassButton real substituindo apenas ./glass-layer por stubs leves sem WebGL/DOM.
const compiled = await build({
  entryPoints: ['src/components/liquid-glass/glass-button.tsx'],
  bundle: true,
  platform: 'node',
  format: 'cjs',
  jsx: 'automatic',
  external: ['react', 'react/jsx-runtime'],
  plugins: [
    {
      name: 'stub-glass-layer',
      setup(b) {
        b.onResolve({ filter: /^\.\/glass-layer$/ }, () => ({ path: 'stub-glass-layer', namespace: 'stub' }));
        b.onLoad({ filter: /.*/, namespace: 'stub' }, () => ({
          contents: `
            const React = require('react');
            exports.GlassLayer = (props) => React.createElement('span', { 'data-stub-layer': true, 'data-disabled': props.disabled ? 'true' : 'false' });
            exports.GlassSwap = ({ children }) => React.createElement(React.Fragment, null, children);
          `,
          loader: 'js',
        }));
      },
    },
  ],
  write: false,
});

const mod = { exports: {} };
new Function('require', 'module', 'exports', compiled.outputFiles[0].text)(require, mod, mod.exports);
const { GlassButton } = mod.exports;

// Mini-harness de hooks React para executar componentes funcionais em isolamento sem instalar dependências.
function renderWithHooks(renderFn) {
  let stateValue;
  let stateInitialized = false;
  let refObj;
  let cleanup;

  const dispatcher = {
    useState(initial) {
      if (!stateInitialized) {
        stateValue = typeof initial === 'function' ? initial() : initial;
        stateInitialized = true;
      }
      const setState = (next) => {
        stateValue = typeof next === 'function' ? next(stateValue) : next;
      };
      return [stateValue, setState];
    },
    useRef(initial) {
      if (!refObj) refObj = { current: initial };
      return refObj;
    },
    useEffect(effect) {
      if (cleanup) cleanup();
      cleanup = effect();
    },
  };

  const internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED;
  const invoke = () => {
    const prev = internals.ReactCurrentDispatcher.current;
    internals.ReactCurrentDispatcher.current = dispatcher;
    try {
      return renderFn();
    } finally {
      internals.ReactCurrentDispatcher.current = prev;
    }
  };

  return {
    render: invoke,
    unmount: () => cleanup?.(),
  };
}

function makeEvent(extra = {}) {
  return {
    defaultPrevented: false,
    propagationStopped: false,
    preventDefault() {
      this.defaultPrevented = true;
    },
    stopPropagation() {
      this.propagationStopped = true;
    },
    ...extra,
  };
}

test('GlassButton nativo preserva type="submit", onClick, onKeyDown e disabled', () => {
  const calls = [];
  const harness = renderWithHooks(() =>
    GlassButton({
      type: 'submit',
      onClick: () => calls.push('click'),
      onKeyDown: (e) => calls.push(`key:${e.key}`),
      children: 'Enviar',
    })
  );

  const el = harness.render();
  assert.equal(el.type, 'button');
  assert.equal(el.props.type, 'submit');
  assert.equal(el.props.disabled, false);

  const clickEv = makeEvent();
  el.props.onClick(clickEv);
  assert.equal(clickEv.defaultPrevented, false);

  const keyEv = makeEvent({ key: 'Enter' });
  el.props.onKeyDown(keyEv);
  assert.deepEqual(calls, ['click', 'key:Enter']);
  harness.unmount();
});

test('GlassButton asChild compõe onClick e onKeyDown do botão e do filho', () => {
  const calls = [];
  const child = React.createElement(
    'a',
    {
      href: '/barbearias',
      onClick: () => calls.push('child-click'),
      onKeyDown: (e) => calls.push(`child-key:${e.key}`),
    },
    'Explorar'
  );

  const harness = renderWithHooks(() =>
    GlassButton({
      asChild: true,
      onClick: () => calls.push('parent-click'),
      onKeyDown: (e) => calls.push(`parent-key:${e.key}`),
      children: child,
    })
  );

  const el = harness.render();
  assert.equal(el.type, 'a');
  assert.equal(el.props.href, '/barbearias');
  assert.equal(el.props['aria-disabled'], undefined);

  el.props.onClick(makeEvent());
  el.props.onKeyDown(makeEvent({ key: 'Enter' }));
  assert.deepEqual(calls, ['parent-click', 'child-click', 'parent-key:Enter', 'child-key:Enter']);
  harness.unmount();
});

test('GlassButton asChild disabled bloqueia clique, navegação e ativação por teclado', () => {
  const calls = [];
  const child = React.createElement(
    'a',
    {
      href: '/barbearias',
      onClick: () => calls.push('child-click'),
      onKeyDown: () => calls.push('child-key'),
    },
    'Bloqueado'
  );

  const harness = renderWithHooks(() =>
    GlassButton({
      asChild: true,
      disabled: true,
      onClick: () => calls.push('parent-click'),
      onKeyDown: () => calls.push('parent-key'),
      children: child,
    })
  );

  const el = harness.render();
  assert.equal(el.props['aria-disabled'], true);
  assert.equal(el.props.tabIndex, -1);

  const clickEv = makeEvent();
  el.props.onClick(clickEv);
  assert.equal(clickEv.defaultPrevented, true);
  assert.equal(clickEv.propagationStopped, true);

  const enterEv = makeEvent({ key: 'Enter' });
  el.props.onKeyDown(enterEv);
  assert.equal(enterEv.defaultPrevented, true);

  const spaceEv = makeEvent({ key: ' ' });
  el.props.onKeyDown(spaceEv);
  assert.equal(spaceEv.defaultPrevented, true);

  assert.deepEqual(calls, []);
  harness.unmount();
});

test('GlassButton trata rejeição de Promise em onClick sem gerar unhandledRejection', async () => {
  const unhandled = [];
  const onUnhandled = (reason) => unhandled.push(reason);
  process.on('unhandledRejection', onUnhandled);

  try {
    let rejectPromise;
    const harness = renderWithHooks(() =>
      GlassButton({
        onClick: () =>
          new Promise((_, reject) => {
            rejectPromise = reject;
          }),
        children: 'Salvar',
      })
    );

    const before = harness.render();
    assert.equal(before.props['aria-busy'], undefined);

    before.props.onClick(makeEvent());
    const during = harness.render();
    assert.equal(during.props.disabled, true);
    assert.equal(during.props['aria-busy'], true);

    rejectPromise(new Error('falha simulada'));
    await new Promise((r) => setTimeout(r, 20));

    const after = harness.render();
    assert.equal(after.props.disabled, false);
    assert.equal(after.props['aria-busy'], undefined);
    assert.equal(unhandled.length, 0);
    harness.unmount();
  } finally {
    process.off('unhandledRejection', onUnhandled);
  }
});

test('Sidebar mobile preserva remoção de Liquid Glass', () => {
  const sidebarSource = readFileSync(new URL('../src/components/layout/Sidebar.tsx', import.meta.url), 'utf8');
  assert.equal(sidebarSource.includes('liquid-glass'), false);
  assert.equal(sidebarSource.includes('data-glass-host'), false);
});
