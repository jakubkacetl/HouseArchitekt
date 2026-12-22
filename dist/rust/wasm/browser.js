let wasm;

const cachedTextDecoder = (typeof TextDecoder !== 'undefined' ? new TextDecoder('utf-8', { ignoreBOM: true, fatal: true }) : { decode: () => { throw Error('TextDecoder not available') } } );

if (typeof TextDecoder !== 'undefined') { cachedTextDecoder.decode(); };

let cachedUint8ArrayMemory0 = null;

function getUint8ArrayMemory0() {
    if (cachedUint8ArrayMemory0 === null || cachedUint8ArrayMemory0.byteLength === 0) {
        cachedUint8ArrayMemory0 = new Uint8Array(wasm.memory.buffer);
    }
    return cachedUint8ArrayMemory0;
}

function getStringFromWasm0(ptr, len) {
    ptr = ptr >>> 0;
    return cachedTextDecoder.decode(getUint8ArrayMemory0().subarray(ptr, ptr + len));
}
/**
 * @returns {number}
 */
export function initial_opening_width_mm() {
    const ret = wasm.initial_opening_width_mm();
    return ret;
}

/**
 * @returns {number}
 */
export function initial_second_width_mm() {
    const ret = wasm.initial_second_width_mm();
    return ret;
}

function takeFromExternrefTable0(idx) {
    const value = wasm.__wbindgen_export_0.get(idx);
    wasm.__externref_table_dealloc(idx);
    return value;
}
/**
 * @param {number} opening_width_mm
 * @param {number} second_width_mm
 * @returns {PilotSpans}
 */
export function calculate_lintels(opening_width_mm, second_width_mm) {
    const ret = wasm.calculate_lintels(opening_width_mm, second_width_mm);
    if (ret[2]) {
        throw takeFromExternrefTable0(ret[1]);
    }
    return PilotSpans.__wrap(ret[0]);
}

/**
 * @enum {0 | 1 | 2 | 3}
 */
export const PilotErrorKind = Object.freeze({
    InvalidInput: 0, "0": "InvalidInput",
    FirstOutsideWall: 1, "1": "FirstOutsideWall",
    SecondOutsideWall: 2, "2": "SecondOutsideWall",
    Overlap: 3, "3": "Overlap",
});

const PilotErrorFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_piloterror_free(ptr >>> 0, 1));

export class PilotError {

    static __wrap(ptr) {
        ptr = ptr >>> 0;
        const obj = Object.create(PilotError.prototype);
        obj.__wbg_ptr = ptr;
        PilotErrorFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }

    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PilotErrorFinalization.unregister(this);
        return ptr;
    }

    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_piloterror_free(ptr, 0);
    }
    /**
     * @returns {PilotErrorKind}
     */
    get kind() {
        const ret = wasm.__wbg_get_piloterror_kind(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {PilotErrorKind} arg0
     */
    set kind(arg0) {
        wasm.__wbg_set_piloterror_kind(this.__wbg_ptr, arg0);
    }
    /**
     * @returns {number}
     */
    get amount_mm() {
        const ret = wasm.__wbg_get_piloterror_amount_mm(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} arg0
     */
    set amount_mm(arg0) {
        wasm.__wbg_set_piloterror_amount_mm(this.__wbg_ptr, arg0);
    }
}

const PilotSpansFinalization = (typeof FinalizationRegistry === 'undefined')
    ? { register: () => {}, unregister: () => {} }
    : new FinalizationRegistry(ptr => wasm.__wbg_pilotspans_free(ptr >>> 0, 1));

export class PilotSpans {

    static __wrap(ptr) {
        ptr = ptr >>> 0;
        const obj = Object.create(PilotSpans.prototype);
        obj.__wbg_ptr = ptr;
        PilotSpansFinalization.register(obj, obj.__wbg_ptr, obj);
        return obj;
    }

    __destroy_into_raw() {
        const ptr = this.__wbg_ptr;
        this.__wbg_ptr = 0;
        PilotSpansFinalization.unregister(this);
        return ptr;
    }

    free() {
        const ptr = this.__destroy_into_raw();
        wasm.__wbg_pilotspans_free(ptr, 0);
    }
    /**
     * @returns {number}
     */
    get first_start_mm() {
        const ret = wasm.__wbg_get_piloterror_amount_mm(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} arg0
     */
    set first_start_mm(arg0) {
        wasm.__wbg_set_piloterror_amount_mm(this.__wbg_ptr, arg0);
    }
    /**
     * @returns {number}
     */
    get first_length_mm() {
        const ret = wasm.__wbg_get_pilotspans_first_length_mm(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} arg0
     */
    set first_length_mm(arg0) {
        wasm.__wbg_set_pilotspans_first_length_mm(this.__wbg_ptr, arg0);
    }
    /**
     * @returns {number}
     */
    get first_end_mm() {
        const ret = wasm.__wbg_get_pilotspans_first_end_mm(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} arg0
     */
    set first_end_mm(arg0) {
        wasm.__wbg_set_pilotspans_first_end_mm(this.__wbg_ptr, arg0);
    }
    /**
     * @returns {number}
     */
    get second_start_mm() {
        const ret = wasm.__wbg_get_pilotspans_second_start_mm(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} arg0
     */
    set second_start_mm(arg0) {
        wasm.__wbg_set_pilotspans_second_start_mm(this.__wbg_ptr, arg0);
    }
    /**
     * @returns {number}
     */
    get second_length_mm() {
        const ret = wasm.__wbg_get_pilotspans_second_length_mm(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} arg0
     */
    set second_length_mm(arg0) {
        wasm.__wbg_set_pilotspans_second_length_mm(this.__wbg_ptr, arg0);
    }
    /**
     * @returns {number}
     */
    get second_end_mm() {
        const ret = wasm.__wbg_get_pilotspans_second_end_mm(this.__wbg_ptr);
        return ret;
    }
    /**
     * @param {number} arg0
     */
    set second_end_mm(arg0) {
        wasm.__wbg_set_pilotspans_second_end_mm(this.__wbg_ptr, arg0);
    }
}

async function __wbg_load(module, imports) {
    if (typeof Response === 'function' && module instanceof Response) {
        if (typeof WebAssembly.instantiateStreaming === 'function') {
            try {
                return await WebAssembly.instantiateStreaming(module, imports);

            } catch (e) {
                if (module.headers.get('Content-Type') != 'application/wasm') {
                    console.warn("`WebAssembly.instantiateStreaming` failed because your server does not serve Wasm with `application/wasm` MIME type. Falling back to `WebAssembly.instantiate` which is slower. Original error:\n", e);

                } else {
                    throw e;
                }
            }
        }

        const bytes = await module.arrayBuffer();
        return await WebAssembly.instantiate(bytes, imports);

    } else {
        const instance = await WebAssembly.instantiate(module, imports);

        if (instance instanceof WebAssembly.Instance) {
            return { instance, module };

        } else {
            return instance;
        }
    }
}

function __wbg_get_imports() {
    const imports = {};
    imports.wbg = {};
    imports.wbg.__wbg_piloterror_new = function(arg0) {
        const ret = PilotError.__wrap(arg0);
        return ret;
    };
    imports.wbg.__wbindgen_init_externref_table = function() {
        const table = wasm.__wbindgen_export_0;
        const offset = table.grow(4);
        table.set(0, undefined);
        table.set(offset + 0, undefined);
        table.set(offset + 1, null);
        table.set(offset + 2, true);
        table.set(offset + 3, false);
        ;
    };
    imports.wbg.__wbindgen_throw = function(arg0, arg1) {
        throw new Error(getStringFromWasm0(arg0, arg1));
    };

    return imports;
}

function __wbg_init_memory(imports, memory) {

}

function __wbg_finalize_init(instance, module) {
    wasm = instance.exports;
    __wbg_init.__wbindgen_wasm_module = module;
    cachedUint8ArrayMemory0 = null;


    wasm.__wbindgen_start();
    return wasm;
}

function initSync(module) {
    if (wasm !== undefined) return wasm;


    if (typeof module !== 'undefined') {
        if (Object.getPrototypeOf(module) === Object.prototype) {
            ({module} = module)
        } else {
            console.warn('using deprecated parameters for `initSync()`; pass a single object instead')
        }
    }

    const imports = __wbg_get_imports();

    __wbg_init_memory(imports);

    if (!(module instanceof WebAssembly.Module)) {
        module = new WebAssembly.Module(module);
    }

    const instance = new WebAssembly.Instance(module, imports);

    return __wbg_finalize_init(instance, module);
}

async function __wbg_init(module_or_path) {
    if (wasm !== undefined) return wasm;


    if (typeof module_or_path !== 'undefined') {
        if (Object.getPrototypeOf(module_or_path) === Object.prototype) {
            ({module_or_path} = module_or_path)
        } else {
            console.warn('using deprecated parameters for the initialization function; pass a single object instead')
        }
    }

    if (typeof module_or_path === 'undefined') {
        module_or_path = new URL('browser_bg.wasm', import.meta.url);
    }
    const imports = __wbg_get_imports();

    if (typeof module_or_path === 'string' || (typeof Request === 'function' && module_or_path instanceof Request) || (typeof URL === 'function' && module_or_path instanceof URL)) {
        module_or_path = fetch(module_or_path);
    }

    __wbg_init_memory(imports);

    const { instance, module } = await __wbg_load(await module_or_path, imports);

    return __wbg_finalize_init(instance, module);
}

export { initSync };
export default __wbg_init;
