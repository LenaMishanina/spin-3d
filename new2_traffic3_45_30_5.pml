/* Traffic-light controller, intermediate level, variants 45, 30 and 5. */
#define WD 0
#define DN 1
#define NS 2
#define DE 3
#define WE 4

mtype = { RED, GREEN };

/* One waiting car per lane. Its sensor is also its request. */
mtype LIGHT[5];
bool SENSE[5];
/* Toggles once when a controller acknowledges a completed passage. */
bool passage_parity;

/* WD and DN share the lock. The turn breaks ties only. */
bool ZONE45_LOCK;
bool WD_RESERVED;
byte TURN45 = WD;

#define CONFLICTS_RED(lane) ( \
    ((lane) == NS && LIGHT[DE] == RED && LIGHT[WE] == RED) || \
    ((lane) == DE && LIGHT[NS] == RED) || \
    ((lane) == WE && LIGHT[NS] == RED))

/* A reservation blocks new conflicting grants while existing cars finish.
   One NS signal protects both crossings with WD. */
#define RESERVATION_OK(lane) ( \
    ((lane) == WD && LIGHT[NS] == RED && LIGHT[DE] == RED) || \
    ((lane) == DN && LIGHT[NS] == RED) || \
    ((lane) == NS && !ZONE45_LOCK) || \
    ((lane) == DE && !WD_RESERVED) || \
    ((lane) == WE))

inline serve(lane)
{
    atomic {
        RESERVATION_OK(lane) ->
        LIGHT[lane] = GREEN;
        printf("green: lane %d\n", lane)
    };
    atomic {
        !SENSE[lane] ->
        LIGHT[lane] = RED;
        passage_parity = !passage_parity;
        printf("red: lane %d\n", lane)
    }
}

proctype Zone45Controller(byte lane, other)
{
    do
    :: atomic {
            SENSE[lane] && !ZONE45_LOCK &&
            (!SENSE[other] || TURN45 == lane) ->
            ZONE45_LOCK = true;
            WD_RESERVED = (lane == WD);
            TURN45 = other
        };
        serve(lane);
        /* Release only after the light has turned red. */
        atomic {
            WD_RESERVED = false;
            ZONE45_LOCK = false
        }
    od
}

proctype Controller(byte lane)
{
    do
    :: SENSE[lane] && CONFLICTS_RED(lane) ->
        /* No lock in zones 30 and 5: another controller may pass its check. */
        serve(lane)
    od
}

proctype Traffic(byte lane)
{
    do
    :: LIGHT[lane] == RED ->
        SENSE[lane] = true;
        LIGHT[lane] == GREEN ->
        printf("passing: lane %d\n", lane);
        SENSE[lane] = false
    od
}

init
{
    atomic {
        LIGHT[WD] = RED; LIGHT[DN] = RED;
        LIGHT[NS] = RED; LIGHT[DE] = RED; LIGHT[WE] = RED;
        run Zone45Controller(WD, DN); run Traffic(WD);
        run Zone45Controller(DN, WD); run Traffic(DN);
        run Controller(NS); run Traffic(NS);
        run Controller(DE); run Traffic(DE);
        run Controller(WE); run Traffic(WE)
    }
}

#ifdef CHECK_LTL
/* Safety: conflicting lights must never be green together. */
ltl safe_45 { [] !(LIGHT[WD] == GREEN && LIGHT[DN] == GREEN) }
ltl safe_30 { [] !(LIGHT[NS] == GREEN && LIGHT[DE] == GREEN) }
ltl safe_05 { [] !(LIGHT[NS] == GREEN && LIGHT[WE] == GREEN) }
ltl safe_WD_NS { [] !(LIGHT[WD] == GREEN && LIGHT[NS] == GREEN) }
ltl safe_DN_NS { [] !(LIGHT[DN] == GREEN && LIGHT[NS] == GREEN) }
ltl safe_WD_DE { [] !(LIGHT[WD] == GREEN && LIGHT[DE] == GREEN) }

/* Global progress: infinitely many completed service cycles. */
ltl progress_all { ([]<> passage_parity) && ([]<> !passage_parity) }

/* Liveness: only a car that has received green can clear its sensor. */
ltl liveness_WD { [] (SENSE[WD] -> <> !SENSE[WD]) }
ltl liveness_DN { [] (SENSE[DN] -> <> !SENSE[DN]) }
ltl liveness_NS { [] (SENSE[NS] -> <> !SENSE[NS]) }
ltl liveness_DE { [] (SENSE[DE] -> <> !SENSE[DE]) }
ltl liveness_WE { [] (SENSE[WE] -> <> !SENSE[WE]) }
#endif
