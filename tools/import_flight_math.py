"""Import the small double-precision subset shared by desktop and WASM.

Pass the published musl-1.2.6.tar.gz archive to this offline tool. The resulting
source files are checked in. Normal builds need neither a download nor this tool.
"""
from hashlib import sha256
from pathlib import Path
import argparse
import tarfile


SOURCE = 'musl-1.2.6/'
DIGEST = 'd585fd3b613c66151fc3249e8ed44f77020cb5e6c1e635a616d3f9f82460512a'
KERNELS = """
sin cos __sin __cos __rem_pio2 __rem_pio2_large atan atan2 asin acos
exp expm1 pow log cbrt hypot exp_data log_data pow_data
__math_xflow __math_uflow __math_oflow __math_divzero __math_invalid
""".split()
TABLES = ('exp_data', 'log_data', 'pow_data')
DEST = Path(__file__).resolve().parents[1] / 'simulation/vendor/musl'


def import_subset(path):
    if sha256(path.read_bytes()).hexdigest() != DIGEST:
        raise ValueError('expected the original musl 1.2.6 source archive')
    DEST.mkdir(parents=True, exist_ok=True)
    with tarfile.open(path, 'r:gz') as archive:
        def read(name):
            return archive.extractfile(SOURCE+name).read().decode()

        # These are private functions, never replacements for the host libc.
        # Include math.h *before* defining the local name map.
        header = read('src/internal/libm.h')
        helpers = header[header.index('/* Support non-nearest'):header.index('hidden int    __rem_pio2_large')]
        # Keep the upstream volatile stores. Mark their destinations as used
        # without introducing an additional load or changing warning flags.
        helpers = helpers.replace('\ty = x;\n}', '\ty = x;\n\t(void)&y;\n}')
        functions = [name for name in KERNELS if name not in TABLES]
        names = functions + ['__exp_data', '__log_data', '__pow_log_data']
        aliases = ['#define '+name+' si_num_'+name.replace('__', 'kernel_') for name in names]
        declarations = [line.removeprefix('hidden ') for line in header.splitlines()
                        if line.startswith('hidden ') and line.split('(')[0].split()[-1] in functions]
        local = """/* musl 1.2.6 double helpers with a private Sitara symbol map. See COPYRIGHT. */
#ifndef SITARA_MUSL_LIBM_H
#define SITARA_MUSL_LIBM_H
#include <stdint.h>
#include <float.h>
#include <math.h>

#if FLT_EVAL_METHOD != 0 || DBL_MANT_DIG != 53
#error The flight integrator requires binary64 with no excess precision
#endif
#undef __FP_FAST_FMA
#define __FP_FAST_FMA 0
#define hidden
""" + '\n'.join(aliases) + '\ndouble si_num_atan(double);\n' + '\n'.join(declarations)
        (DEST/'libm.h').write_text(local+'\n\n'+helpers+'#endif\n')
        for filename in [k+'.c' for k in KERNELS]+[k+'.h' for k in TABLES]:
            body = read('src/math/'+filename)
            body = body.replace('#include <features.h>', '#include "libm.h"')
            if filename in ('cbrt.c', 'hypot.c'):
                body = body.replace('#include <math.h>', '#include "libm.h"')
            body = '\n'.join(line.rstrip() for line in body.splitlines())
            (DEST/filename).write_text(body.rstrip()+'\n')
        (DEST/'COPYRIGHT').write_text(read('COPYRIGHT'))
        sun = read('src/math/sin.c').split('/* sin(x)')[0]
        arm = read('src/math/exp_data.h').split('#ifndef')[0]
        (DEST/'notices.txt').write_text('musl 1.2.6, selected math routines\n\n'+sun+arm+'\n'+read('COPYRIGHT'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('archive', type=Path)
    import_subset(parser.parse_args().archive)
