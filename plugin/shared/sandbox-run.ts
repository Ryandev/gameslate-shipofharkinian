import { loadQuickJs } from '@gameslate/sdk/host';
import { build } from 'esbuild';
import { shouldInterruptAfterDeadline } from 'quickjs-emscripten-core';

/*
 * Tests only: runs `code` (TypeScript importing from `dir`) in QuickJS, as the core's sandbox
 * would, and returns what it puts in `globalThis.result`. Node is linear where QuickJS is
 * quadratic (a string built by `+=` a piece at a time), so a cost only the sandbox has shows
 * here as running out of `budgetMs`.
 */
export async function runInSandbox(code: string, dir: string, budgetMs: number): Promise<unknown> {
    const out = await build({
        stdin: { contents: code, resolveDir: dir, loader: 'ts' },
        bundle: true,
        format: 'iife',
        platform: 'neutral',
        write: false,
    });
    const [file] = out.outputFiles;
    if (!file) throw new Error('esbuild wrote no bundle');
    const runtime = (await loadQuickJs()).newRuntime();
    runtime.setInterruptHandler(shouldInterruptAfterDeadline(Date.now() + budgetMs));
    const vm = runtime.newContext();
    try {
        vm.unwrapResult(vm.evalCode(file.text)).dispose();
        const result = vm.getProp(vm.global, 'result');
        const value: unknown = vm.dump(result);
        result.dispose();
        return value;
    } finally {
        vm.dispose();
        runtime.dispose();
    }
}
