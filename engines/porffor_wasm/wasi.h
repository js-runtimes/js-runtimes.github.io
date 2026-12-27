// What Porffor's C uses and the WASI SDK has not got. A program that needs one of these functions gets an error from it.
#include <errno.h>
#include <stddef.h>
#include <sys/mman.h>

#define tzset() ((void)0)
#define madvise(address, length, advice) 0
static inline int dup(int file) { return -1; }
static inline int dup2(int file, int other) { return -1; }

#undef MAP_NORESERVE
#define MAP_NORESERVE 0
#define ESOCKTNOSUPPORT 94
#define ESHUTDOWN 108
#define EHOSTDOWN 112
#define ENODATA 61

// a program in WebAssembly has no terminal with a size, no other processes and no user
struct winsize { unsigned short ws_row, ws_col; };
#define TIOCGWINSZ 0x5413
static inline int getppid(void) { return 0; }
static inline int kill(int process, int signal) { errno = ENOSYS; return -1; }
static inline int getuid(void) { return 0; }
static inline int getgid(void) { return 0; }
static inline int geteuid(void) { return 0; }
static inline int getegid(void) { return 0; }
