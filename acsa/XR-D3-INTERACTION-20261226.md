# ACSA XR · D3 — interacción, Neural Lab y práctica colaborativa

Integration branch only. Existing agents, voice identities, private gate, commercial
platform, default case, published teacher scenarios, course entitlements, AI quotas,
Neural Lab training roles, feedback routes, source approvals, trial activation and
withdrawal remain in place.

* Shared case-aware reflection for the 50 D2 fictional library cases. Daniel uses
  scenario history, current simulated response and uncertainty rather than
  invented history. Apollo and Sophia reason over recorded XABCDE/SAMPLE/OPQRST,
  comparison and transfer. Voice commands proposing primary/secondary assessment
  or transfer require confirmation; physical contact interventions remain guarded.
  Deterioration voice is queued without aborting ongoing dictation or a reply.
* Neural Lab can train the library cases via the existing trainer authorization,
  consent, feedback, and released-variant system. Library training sessions have
  explicit case identity and xr-d3-v1 revision, visible to reviewers and in A/B comparisons; the original trauma stays
  neural-e3-v1. Exact-match runtime lookup uses approved active local variants
  scoped to case, revision, agent, topic and SHA-256 question/answer hashes.
  Provider remains opt-in, uses the same entitlement, quotas, approved academic
  and Neural Lab sources, and receives only synthetic clinical context from the
  fixed catalog. If unavailable, preserve local dialogue. No ordinary student
  dialogues are automatically enrolled as training transcripts.
* Collaborative observation (not shared avatar multiplayer): host runs the case;
  up to four explicitly invited, authorized paramedic course members may observe
  synthetic state over a 2.5-second polling channel. Assigned faculty/directors/admins
  can send four preset educational prompts, not remote clinical actions. Invitation
  is random, expires at 60 minutes, can be revoked, only a single room per host.
  No audio, questions, rationale, real patient data or names sent in frames.
  Observers see stale warnings; collaboration unavailable during assessment.
* Library results may be saved explicitly as self-declared evidence counts;
  old teacher scenario results/assignments unchanged. Authorized teacher accesses
  active paramedic students' library results. No clinical score or competency claim.

## Deployment prerequisites (D4)

1. PostgreSQL apply in authorized staging, after verifying the production versions
   of existing Neural Lab schema/view/trigger and academic roles. Apply
   acsa/database/acsa-xr-d3-neural.sql and acsa/database/acsa-xr-d3-team.sql only
   after testing with isolated accounts. Deploy existing acsa-intelligence, acsa-neural-training and
   acsa-neural-evolution functions **with** new compatibility changes and same
   secrets; never replace keys, provider or agents.
2. Test real mobile/desktop microphone and Kokoro, consent on/off, online/offline,
   all agents, case variant training, approved/withdrawn exact matching, and
   accounts in distinct browser sessions. Test actual room invitation, revocation,
   stale frames, authorization, instructor notices, evidence legajo and privacy.
3. Full shared-patient co-manipulation/avatars, live audio, clinical calibration,
   signed APK and release are not shipped by this integration. Existing 3D/VR/AR
   must be validated on actual hardware in D4.

CI database tests use a disposable PostgreSQL instance with dependency fixtures,
   not YUNA data or real training evaluations. Client-state reports are observations,
   not tamper-proof clinical assessments.
