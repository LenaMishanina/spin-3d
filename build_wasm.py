from pathlib import Path
import json,sys,subprocess,shutil,tempfile,os
root=Path(__file__).resolve().parent
src=Path(sys.argv[1]).resolve()/'Src'
tmp=tempfile.TemporaryDirectory()
shutil.copytree(src,tmp.name,dirs_exist_ok=True)
os.chdir(tmp.name)
subprocess.run(['bison','-y','-d','spin.y'],check=True)
model='new2_traffic3_45_30_5.pml'
shutil.copy(root/model,model)
data=subprocess.check_output(['gcc','-E','-x','c','-nostdinc',model],text=True)
p=Path("main.c")
s=p.read_text(encoding="latin1").replace('main(int argc, char *argv[])','spin_main(int argc, char *argv[])').replace('preprocess(argv[1], out1, 0);',';').replace('fopen(out1, "r")','fmemopen(model_input, sizeof(model_input)-1, "r")')
s=s.replace('sched();\n\t\talldone(nr_errs);','sched(); return 0;')
s='static char model_input[]='+json.dumps(data)+';\n'+s
s+="""
int system(const char *cmd){return -1;}
#include <termios.h>
int tcgetattr(int fd, struct termios *p){return -1;}
int tcsetattr(int fd,int act,const struct termios *p){return -1;}
void begin_sim(int seed) {
 static char opt[32]; sprintf(opt,"-n%d",seed);
 static char *args[]={"spin","-p","-g",opt,"new2_traffic3_45_30_5.pml",NULL};
 spin_main(5,args);
}
void advance_sim(void) {sched();}
"""
p.write_text(s,encoding="latin1")
p=Path("sched.c")
s=p.read_text(encoding="latin1").replace('RunList *Y = NULL;','static RunList *Y = NULL;').replace('int go, notbeyond = 0;', 'int go; static int notbeyond = 0; int end=depth+32; if(depth) goto resume_sim;').replace('while (X_lst)\n\t{\tcontext', 'resume_sim: while (X_lst)\n\t{ if(depth>=end){fflush(stdout);return;} context')
assert 'resume_sim:' in s
p.write_text(s,encoding="latin1")
flags='cc -target wasm32-wasi -O2 -g0 -DNXT -D_WASI_EMULATED_SIGNAL -lwasi-emulated-signal -mexec-model=reactor -Wl,--export=begin_sim -Wl,--export=advance_sim -Wl,-z,stack-size=2097152 -w'.split()
subprocess.run(['zig',*flags,*sorted(str(f) for f in Path('.').glob('*.c')),'-o',str(root/'Spin3D/web/spin.wasm')],check=True)
os.chdir(root)

