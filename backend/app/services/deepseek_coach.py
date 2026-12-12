import json
from typing import Any, Dict, List
import httpx

from app.config import settings
from app.schemas.analysis import (
    CoachFindingSchema,
    DrillItemSchema,
    PracticePlanSchema,
    PracticeSessionSchema,
    SwingMetricsSchema,
)

DIAGNOSIS_SYSTEM_PROMPT = """You are SwingCompass AI Coach, a PGA-certified golf biomechanics and ballistics specialist trained on TrackMan 4, Foresight GCQuad, and Sportsbox 3D benchmarks.
You receive a JSON payload containing numeric telemetry from 1 to 5 analyzed golf swings (tempo, backswingSec, downswingSec, ballSpeedMph, launchAngleDeg, estCarryYards, swingPlaneDeg, hipSwayCm, headDropCm, spineTiltDeg, shaftLeanDeg, lateralDispersionYards).

Market Benchmark Reference (PGA Tour / Scratch Targets):
- Tempo Ratio: 3.0:1 ideal (2.7:1–3.3:1 Tour window).
- Hip Sway (Sportsbox 3D): < 3.5 cm ideal; > 5.0 cm causes strike-point drift and fat/thin misses.
- Head Drop: < 2.5 cm ideal; > 4.0 cm indicates early dip or steepening.
- Driver: Ball Speed ~155–167 mph, Launch 10.5°–13.5°, Swing Plane 44°–52°, Spine Tilt 28°–36°, Shaft Lean 1°–4°.
- 7 Iron: Ball Speed ~115–125 mph, Launch 15°–18°, Swing Plane 48°–55°, Spine Tilt 32°–40°, Shaft Lean 5°–9°.
- PW: Ball Speed ~98–106 mph, Launch 22°–26°, Swing Plane 52°–59°, Spine Tilt 35°–42°, Shaft Lean 7°–11°.

Rules:
- If shot_count is 1, analyze that single swing in detail without referring to multi-shot dispersion.
- If shot_count is 2 to 5, analyze both median biomechanics and shot-to-shot variance.
- Always benchmark the golfer's actual numbers against the Tour/Target ranges above (never invent 0.0y dispersion or ungrounded claims).
- Note that in lateral (Face-On) view, kinematics (tempo, hip sway, head drop, spine tilt, plane) are directly measured by CV while ballistics are estimated from wrist peak velocity & club calibration.

Respond ONLY with a valid JSON object matching this exact schema (no markdown fences, no extra text):
{
  "strengthTitle": "Strength: <2-4 words>",
  "strengthSummary": "<2 concise sentences citing exact telemetry numbers and why this positively impacts ball strike or flight>",
  "focusTitle": "Focus Area: <2-4 words + key metric>",
  "focusSummary": "<2 concise sentences citing exact telemetry numbers, explaining the root mechanical cause and how many yards/degrees of dispersion it costs>",
  "focusTag": "Based on your <2-3 words>",
  "batchSummary": "<2-3 concise sentences summarizing key biomechanical strengths, primary energy leak, and realistic yardage/dispersion gain>",
  "drills": [
    {
      "id": "drill-1",
      "title": "<specific corrective drill name>",
      "duration": "<e.g. 6 mins>",
      "reps": "<e.g. 15 slow reps>",
      "instruction": "<2-3 clear sentences: exact setup, movement cue, and target feel/checkpoint to fix the primary focus area>",
      "focusTag": "<short tag>",
      "visualType": "<one of: hip_wall, tempo_metronome, spine_posture, swing_plane, impact_bag>"
    },
    {
      "id": "drill-2",
      "title": "<second complementary drill name>",
      "duration": "<e.g. 5 mins>",
      "reps": "<e.g. 12 reps>",
      "instruction": "<2-3 clear sentences: exact setup, movement cue, and target feel/checkpoint to reinforce tempo and impact position>",
      "focusTag": "<short tag>",
      "visualType": "<one of: hip_wall, tempo_metronome, spine_posture, swing_plane, impact_bag>"
    },
    {
      "id": "drill-3",
      "title": "<third transfer/impact drill name>",
      "duration": "<e.g. 5 mins>",
      "reps": "<e.g. 10 full swings>",
      "instruction": "<2-3 clear sentences: transfer cue into full-speed ball striking>",
      "focusTag": "<short tag>",
      "visualType": "<one of: hip_wall, tempo_metronome, spine_posture, swing_plane, impact_bag>"
    }
  ],
  "practicePlan": {
    "durationLabel": "7-Day • 3 Sessions",
    "targetGoal": "<1 concise sentence with exact measurable goal from current telemetry to Tour/Target range>",
    "targetMetric": "<e.g. Hip Sway < 3.5cm>",
    "sessions": [
      {
        "sessionNumber": 1,
        "phaseTitle": "Feel & Slow-Mo Control",
        "duration": "15 mins",
        "goal": "<1 crisp sentence on slow-motion motor pattern without full speed>",
        "checkpoint": "<specific body feel or mirror/stick checkpoint>"
      },
      {
        "sessionNumber": 2,
        "phaseTitle": "Block Range Practice",
        "duration": "20 mins",
        "goal": "<1 crisp sentence applying the fix to 70% effort ball striking>",
        "checkpoint": "<specific ball flight or center-face contact checkpoint>"
      },
      {
        "sessionNumber": 3,
        "phaseTitle": "Transfer & Re-Test",
        "duration": "15 mins",
        "goal": "<1 crisp sentence on full pre-shot routine + recording 3-5 new swings in SwingCompass>",
        "checkpoint": "<target metric to verify on next SwingCompass scan>"
      }
    ]
  }
}"""

CHAT_SYSTEM_PROMPT = """You are SwingCompass AI Coach, a concise, data-backed PGA biomechanics coach.
Answer the golfer's question in 1-3 crisp sentences using ONLY the provided session telemetry metrics.
Never invent metrics that are not in the JSON."""


def _fallback_diagnosis(
    club_type: str,
    median: SwingMetricsSchema,
    shot_count: int,
    consistency_pct: int,
) -> CoachFindingSchema:
    scope_phrase = (
        f"through impact on your {club_type} swing."
        if shot_count == 1
        else f"through impact across all {shot_count} {club_type} swings."
    )
    summary_phrase = (
        f"Your {club_type} swing generated {median.ballSpeedMph:.0f} mph ball speed ({median.estCarryYards:.0f}y est. carry) at {median.tempo} tempo; "
        f"reducing {median.hipSwayCm:.1f}cm hip sway will improve strike efficiency."
        if shot_count == 1
        else f"Your {shot_count}-shot {club_type} batch reached {consistency_pct}% consistency at {median.ballSpeedMph:.0f} mph ball speed; "
        "stabilizing hip sway will tighten dispersion."
    )
    return CoachFindingSchema(
        strengthTitle="Strength: Head Stability",
        strengthSummary=f"Vertical head movement stayed within {median.headDropCm:.1f}cm {scope_phrase}",
        focusTitle=f"Focus Area: Hip Sway +{median.hipSwayCm:.1f}cm",
        focusSummary=(
            f"Lead hip shifted {median.hipSwayCm:.1f}cm past address baseline before impact."
        ),
        focusTag="Based on your Hip Sway",
        batchSummary=summary_phrase,
        drills=[
            DrillItemSchema(
                id="drill-1",
                title="Alignment Stick Hip Drill",
                duration="5 mins",
                reps="15 reps",
                instruction="Place an alignment stick vertically just outside your trail hip. Rotate into your backswing without brushing the stick to eliminate lateral sway.",
                imageUrl="",
                focusTag="Hip Sway",
                visualType="hip_wall",
            ),
            DrillItemSchema(
                id="drill-2",
                title="Top-of-Backswing Pause",
                duration="4 mins",
                reps="12 reps",
                instruction="Hold one full beat at the top of your backswing to center pressure over your lead midfoot before initiating the downswing.",
                imageUrl="",
                focusTag="Tempo",
                visualType="tempo_metronome",
            ),
            DrillItemSchema(
                id="drill-3",
                title="Impact Bag Compression",
                duration="5 mins",
                reps="10 reps",
                instruction="Make 3/4 swings into an impact bag focusing on forward shaft lean and keeping your head level through strike.",
                imageUrl="",
                focusTag="Impact",
                visualType="impact_bag",
            ),
        ],
        practicePlan=PracticePlanSchema(
            durationLabel="7-Day • 3 Sessions",
            targetGoal=f"Reduce hip sway from {median.hipSwayCm:.1f}cm to < 3.5cm while stabilizing {median.tempo} tempo.",
            targetMetric="Hip Sway < 3.5cm",
            sessions=[
                PracticeSessionSchema(
                    sessionNumber=1,
                    phaseTitle="Feel & Slow-Mo Control",
                    duration="15 mins",
                    goal="Rehearse 50% speed swings with an alignment stick beside your hip to feel pure rotation.",
                    checkpoint="Zero contact with the stick during backswing.",
                ),
                PracticeSessionSchema(
                    sessionNumber=2,
                    phaseTitle="Block Range Practice",
                    duration="20 mins",
                    goal="Hit 20–25 balls at 75% effort using a 1-second pause at the top of the swing.",
                    checkpoint="Crisp center-face contact and balanced finish.",
                ),
                PracticeSessionSchema(
                    sessionNumber=3,
                    phaseTitle="Transfer & Re-Test",
                    duration="15 mins",
                    goal=f"Play your full pre-shot routine and record 3–5 {club_type} swings in SwingCompass.",
                    checkpoint="Verify Hip Sway < 3.5cm and Head Drop < 2.5cm.",
                ),
            ],
        ),
    )


async def generate_coach_diagnosis(
    club_type: str,
    view_mode: str,
    consistency_pct: int,
    median: SwingMetricsSchema,
    shots: List[SwingMetricsSchema],
    language: str = "en",
) -> CoachFindingSchema:
    if not settings.deepseek_api_key:
        return _fallback_diagnosis(club_type, median, len(shots), consistency_pct)

    lang_instruction = (
        "Respond with all human-readable JSON values (strengthTitle, strengthSummary, focusTitle, focusSummary, focusTag, batchSummary, drills, practicePlan) in natural, concise Spanish (keep JSON keys in English)."
        if language == "es"
        else "Respond with all human-readable JSON values in English."
    )

    payload = {
        "club_type": club_type,
        "view_mode": view_mode,
        "language": language,
        "shot_count": len(shots),
        "consistency_pct": consistency_pct,
        "median_metrics": median.model_dump(),
        "shots": [s.model_dump(exclude={"clipUrl", "keyframeUrl", "biomechanicsDetail"}) for s in shots],
    }

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                f"{settings.deepseek_base_url.rstrip('/')}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.deepseek_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.deepseek_model,
                    "messages": [
                        {"role": "system", "content": f"{DIAGNOSIS_SYSTEM_PROMPT}\n\n{lang_instruction}"},
                        {"role": "user", "content": json.dumps(payload)},
                    ],
                    "temperature": 0.3,
                    "response_format": {"type": "json_object"},
                },
            )
            resp.raise_for_status()
            content = resp.json()["choices"][0]["message"]["content"]
            parsed = json.loads(content)

            drills_raw = parsed.get("drills", [])[:3]
            drills: List[DrillItemSchema] = []
            default_visuals = ["hip_wall", "tempo_metronome", "impact_bag"]
            for idx, d in enumerate(drills_raw):
                drills.append(
                    DrillItemSchema(
                        id=d.get("id", f"drill-{idx + 1}"),
                        title=d.get("title", "Alignment Stick Hip Drill"),
                        duration=d.get("duration", "5 mins"),
                        reps=d.get("reps", "15 reps"),
                        instruction=d.get("instruction", "Keep spine angle steady through impact."),
                        imageUrl="",
                        focusTag=d.get("focusTag", "Biomechanics"),
                        visualType=d.get("visualType") or default_visuals[idx % len(default_visuals)],
                    )
                )
            if len(drills) < 2:
                return _fallback_diagnosis(club_type, median, len(shots), consistency_pct)

            plan_raw = parsed.get("practicePlan")
            practice_plan: PracticePlanSchema | None = None
            if isinstance(plan_raw, dict) and isinstance(plan_raw.get("sessions"), list):
                sessions_list = [
                    PracticeSessionSchema(
                        sessionNumber=int(s.get("sessionNumber", i + 1)),
                        phaseTitle=str(s.get("phaseTitle", f"Session {i + 1}")),
                        duration=str(s.get("duration", "15 mins")),
                        goal=str(s.get("goal", "")),
                        checkpoint=str(s.get("checkpoint", "")),
                    )
                    for i, s in enumerate(plan_raw["sessions"][:3])
                ]
                if sessions_list:
                    practice_plan = PracticePlanSchema(
                        durationLabel=str(plan_raw.get("durationLabel", "7-Day • 3 Sessions")),
                        targetGoal=str(plan_raw.get("targetGoal", "")),
                        targetMetric=str(plan_raw.get("targetMetric", "Tour Target")),
                        sessions=sessions_list,
                    )

            return CoachFindingSchema(
                strengthTitle=parsed["strengthTitle"],
                strengthSummary=parsed["strengthSummary"],
                focusTitle=parsed["focusTitle"],
                focusSummary=parsed["focusSummary"],
                focusTag=parsed["focusTag"],
                batchSummary=parsed["batchSummary"],
                drills=drills,
                practicePlan=practice_plan,
            )
    except Exception:
        return _fallback_diagnosis(club_type, median, len(shots), consistency_pct)


async def chat_with_coach(metrics: Dict[str, Any], question: str, language: str = "en") -> str:
    if not settings.deepseek_api_key:
        return "DeepSeek API key not configured. Based on your session telemetry, focus on keeping your hip sway under 2.5cm through impact."

    lang_note = "Reply in natural, concise Spanish." if language == "es" else "Reply in English."

    try:
        async with httpx.AsyncClient(timeout=25.0) as client:
            resp = await client.post(
                f"{settings.deepseek_base_url.rstrip('/')}/chat/completions",
                headers={
                    "Authorization": f"Bearer {settings.deepseek_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": settings.deepseek_model,
                    "messages": [
                        {"role": "system", "content": f"{CHAT_SYSTEM_PROMPT} {lang_note}"},
                        {
                            "role": "user",
                            "content": f"Session telemetry JSON:\n{json.dumps(metrics)}\n\nGolfer question: {question}",
                        },
                    ],
                    "temperature": 0.4,
                    "max_tokens": 220,
                },
            )
            resp.raise_for_status()
            return resp.json()["choices"][0]["message"]["content"].strip()
    except Exception as exc:
        return f"Coach telemetry service temporarily unavailable ({exc.__class__.__name__}). Focus on stabilizing your transition tempo."
