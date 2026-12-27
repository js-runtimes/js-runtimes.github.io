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
