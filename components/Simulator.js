"use client";

import { useMemo, useState } from "react";

const TODAY = new Date();

const ROLE_PERSONAS = {
  Software_Engineer: [
    { name: "The Detail-Oriented Architect", risk: "balanced", style: "systematic" },
    { name: "The Collaborative Innovator", risk: "balanced", style: "collaborative" },
    { name: "The Agile Practitioner", risk: "bold", style: "delivery" },
  ],
  Data_Scientist: [
    { name: "The Empirical Alchemist", risk: "balanced", style: "experimental" },
    { name: "The Ethical Oracle", risk: "cautious", style: "ethical" },
    { name: "The Tactical Explorer", risk: "bold", style: "explorative" },
  ],
  DevOps_Engineer: [
    { name: "The Silent Automaton", risk: "cautious", style: "stability" },
    { name: "The Risk-Seeking Pioneer", risk: "bold", style: "experimental" },
    { name: "The Empathetic Orchestrator", risk: "balanced", style: "collaborative" },
  ],
  Security_Engineer: [
    { name: "Cipher Sentinel", risk: "cautious", style: "defensive" },
    { name: "The Tactical Sentinel", risk: "balanced", style: "defensive" },
    { name: "The Ethical Cartographer", risk: "cautious", style: "ethical" },
  ],
  Solutions_Architect: [
    { name: "The Visionary Orchestrator", risk: "bold", style: "visionary" },
    { name: "The Strategic Diplomat", risk: "balanced", style: "collaborative" },
    { name: "The Pragmatic Catalyst", risk: "balanced", style: "delivery" },
  ],
  IT_Planner: [
    { name: "The Reflective Navigator", risk: "cautious", style: "planning" },
    { name: "The Visionary Mediator", risk: "balanced", style: "visionary" },
    { name: "The Ethical Architect", risk: "cautious", style: "ethical" },
  ],
  QA_Engineer: [
    { name: "The Precision Sentinel", risk: "cautious", style: "quality" },
    { name: "The Resonant Skeptic", risk: "cautious", style: "quality" },
    { name: "The Collaborative Cartographer", risk: "balanced", style: "collaborative" },
  ],
  Data_Architect: [
    { name: "The Logical Cartographer", risk: "balanced", style: "systematic" },
    { name: "The Dynamic Planner", risk: "bold", style: "planning" },
    { name: "The Pragmatic Visionary", risk: "balanced", style: "visionary" },
  ],
};
const ROLE_KEYS = Object.keys(ROLE_PERSONAS);
const DEFAULT_ROLE_MIX = {
  Software_Engineer: 30,
  Data_Scientist: 12,
  DevOps_Engineer: 12,
  Security_Engineer: 10,
  Solutions_Architect: 10,
  IT_Planner: 8,
  QA_Engineer: 10,
  Data_Architect: 8,
};

const EVENT_POOL = [
  {
    key: "incident",
    title: "대규모 장애 징후",
    prompt: "핵심 서비스 응답 속도가 급격히 느려졌습니다.",
    focus: "stability",
    pressure: 8,
  },
  {
    key: "security-audit",
    title: "보안 감사 예고",
    prompt: "외부 감사가 2주 뒤 예정되어 있습니다.",
    focus: "security",
    pressure: 7,
  },
  {
    key: "big-client",
    title: "대형 고객 PoC 요청",
    prompt: "짧은 일정으로 고난도 기능 데모를 요청받았습니다.",
    focus: "delivery",
    pressure: 9,
  },
  {
    key: "hiring-market",
    title: "채용 시장 완화",
    prompt: "우수 인재 풀이 일시적으로 크게 늘었습니다.",
    focus: "people",
    pressure: 5,
  },
  {
    key: "cost-cut",
    title: "예산 절감 요구",
    prompt: "경영진이 운영비 8% 절감을 요청했습니다.",
    focus: "cost",
    pressure: 6,
  },
  {
    key: "ai-wave",
    title: "신규 AI 툴 급부상",
    prompt: "생산성 향상을 위한 도입 여부 판단이 필요합니다.",
    focus: "innovation",
    pressure: 7,
  },
];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function toRoleLabel(role) {
  return role.replaceAll("_", " ");
}

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function weightedPick(entries) {
  const total = entries.reduce((acc, [, weight]) => acc + weight, 0);
  if (total <= 0) return entries[0][0];
  let r = Math.random() * total;
  for (let i = 0; i < entries.length; i += 1) {
    r -= entries[i][1];
    if (r <= 0) return entries[i][0];
  }
  return entries[entries.length - 1][0];
}

function normalizeRoleMix(rawMix) {
  const entries = ROLE_KEYS.map((role) => {
    const n = Number(rawMix?.[role]);
    return [role, Number.isFinite(n) ? clamp(n, 0, 100) : 0];
  });
  const total = entries.reduce((acc, [, value]) => acc + value, 0);
  if (total <= 0) {
    const even = 1 / ROLE_KEYS.length;
    return Object.fromEntries(ROLE_KEYS.map((role) => [role, even]));
  }
  return Object.fromEntries(entries.map(([role, value]) => [role, value / total]));
}

function parseRoadmap(text, foundingYear) {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const milestones = [];

  lines.forEach((line, index) => {
    const dateMatch = line.match(/^(\d{4})[-./](\d{1,2})\s*[:|-]\s*(.+)$/);
    if (dateMatch) {
      const year = Number(dateMatch[1]);
      const month = clamp(Number(dateMatch[2]), 1, 12);
      const detail = dateMatch[3].trim();
      const monthIndex = (year - foundingYear) * 12 + (month - 1);
      if (monthIndex >= 0) {
        milestones.push({ monthIndex, detail, source: `${year}-${String(month).padStart(2, "0")}` });
      }
      return;
    }

    const offsetMatch = line.match(/^\+?(\d+)\s*(?:m|개월)?\s*[:|-]\s*(.+)$/i);
    if (offsetMatch) {
      milestones.push({
        monthIndex: Number(offsetMatch[1]),
        detail: offsetMatch[2].trim(),
        source: `+${offsetMatch[1]}개월`,
      });
      return;
    }

    milestones.push({ monthIndex: index * 6, detail: line, source: "자동 간격(6개월)" });
  });

  return milestones.sort((a, b) => a.monthIndex - b.monthIndex);
}

function monthToDate(foundingYear, monthIndex) {
  const year = foundingYear + Math.floor(monthIndex / 12);
  const month = (monthIndex % 12) + 1;
  return { year, month };
}

function buildTeam(initialSize, roleMix) {
  const roleWeights = ROLE_KEYS.map((role) => [role, roleMix[role] || 0]);
  const team = [];
  for (let i = 0; i < initialSize; i += 1) {
    const role = weightedPick(roleWeights);
    const persona = pick(ROLE_PERSONAS[role]);
    team.push({
      id: `M-${String(i + 1).padStart(4, "0")}`,
      role,
      persona,
      energy: clamp(50 + Math.floor(Math.random() * 45), 1, 100),
      influence: clamp(35 + Math.floor(Math.random() * 55), 1, 100),
    });
  }
  return team;
}

function estimateAction(member, event) {
  const { persona, role } = member;
  const impact = { morale: 0, tech: 0, burnout: 0, headcount: 0, delivery: 0 };

  if (persona.style === "defensive" || event.focus === "security") {
    impact.tech += 1;
    impact.delivery -= 1;
    impact.burnout += 1;
  }
  if (persona.style === "collaborative") {
    impact.morale += 2;
    impact.delivery += 1;
  }
  if (persona.style === "experimental" || persona.style === "explorative") {
    impact.tech += 2;
    impact.burnout += 1;
  }
  if (persona.style === "quality" || persona.style === "systematic") {
    impact.delivery -= 1;
    impact.tech += 1;
    impact.morale += 1;
  }
  if (persona.style === "visionary" && event.focus === "innovation") {
    impact.tech += 3;
    impact.delivery += 1;
  }
  if (persona.style === "delivery" && event.focus === "delivery") {
    impact.delivery += 3;
    impact.burnout += 2;
  }
  if (persona.risk === "bold") {
    impact.delivery += 1;
    impact.burnout += 1;
  }
  if (persona.risk === "cautious") {
    impact.delivery -= 1;
    impact.morale += 1;
  }

  const action = `${toRoleLabel(role)} ${persona.name}이(가) ${event.focus} 중심 대응안을 제시`;

  return { action, impact };
}

function createSimulation(config) {
  const foundingYear = clamp(Number(config.foundingYear), 1980, TODAY.getFullYear());
  const initialSize = clamp(Number(config.initialSize), 3, 10000);
  const currentSize = clamp(Number(config.currentSize), initialSize, 100000);
  const annualAttrition = clamp(Number(config.annualAttrition), 0, 70);
  const roadmap = parseRoadmap(config.roadmapText, foundingYear);
  const roleMix = normalizeRoleMix(config.roleMix);

  return {
    config: { foundingYear, initialSize, currentSize, annualAttrition, roadmap, roleMix },
    monthIndex: 0,
    headcount: initialSize,
    morale: 72,
    tech: 18,
    delivery: 60,
    burnout: 20,
    cumulativeLeavers: 0,
    team: buildTeam(initialSize, roleMix),
    logs: [
      {
        monthIndex: 0,
        title: `회사 설립 (${foundingYear}-01)`,
        note: `초기 인원 ${initialSize}명으로 시작 (직업군 비율 적용)`,
        actions: [],
      },
    ],
    lastActions: [],
  };
}

function runMonth(sim) {
  const next = { ...sim };
  next.monthIndex += 1;

  const currentDate = monthToDate(next.config.foundingYear, next.monthIndex);
  const monthlyAttritionRate = next.config.annualAttrition / 12 / 100;

  const plannedMonths = Math.max(24, (TODAY.getFullYear() - next.config.foundingYear + 1) * 12);
  const progressRatio = clamp(next.monthIndex / plannedMonths, 0, 1);
  const plannedSize = Math.round(
    next.config.initialSize + (next.config.currentSize - next.config.initialSize) * progressRatio
  );

  const roadmapHit = next.config.roadmap.filter((m) => m.monthIndex === next.monthIndex);
  const randomEventCount = Math.random() < 0.45 ? 2 : 1;
  const randomEvents = Array.from({ length: randomEventCount }, () => pick(EVENT_POOL));
  const events = [
    ...roadmapHit.map((m) => ({
      key: "roadmap",
      title: "기술 발전 이정표",
      prompt: `${m.detail} (${m.source})`,
      focus: "innovation",
      pressure: 6,
    })),
    ...randomEvents,
  ];

  let monthMoraleDelta = 0;
  let monthTechDelta = 0;
  let monthDeliveryDelta = 0;
  let monthBurnoutDelta = 0;
  const actions = [];

  events.forEach((event) => {
    const localPool = [...next.team];
    const decisionMakers = [];
    for (let i = 0; i < Math.min(3, localPool.length); i += 1) {
      const idx = Math.floor(Math.random() * localPool.length);
      decisionMakers.push(localPool.splice(idx, 1)[0]);
    }

    decisionMakers.forEach((member) => {
      const result = estimateAction(member, event);
      monthMoraleDelta += result.impact.morale;
      monthTechDelta += result.impact.tech;
      monthDeliveryDelta += result.impact.delivery;
      monthBurnoutDelta += result.impact.burnout;
      actions.push({
        event: event.title,
        memberId: member.id,
        role: toRoleLabel(member.role),
        persona: member.persona.name,
        action: result.action,
      });
    });

    monthMoraleDelta -= Math.round(event.pressure / 2);
    monthBurnoutDelta += Math.round(event.pressure / 3);
  });

  next.morale = clamp(next.morale + monthMoraleDelta, 1, 100);
  next.tech = clamp(next.tech + monthTechDelta, 1, 100);
  next.delivery = clamp(next.delivery + monthDeliveryDelta, 1, 100);
  next.burnout = clamp(next.burnout + monthBurnoutDelta, 1, 100);

  const burnoutFactor = 1 + (next.burnout - 20) / 150;
  const moraleFactor = 1 + (60 - next.morale) / 200;
  const leavingRate = clamp(monthlyAttritionRate * burnoutFactor * moraleFactor, 0, 0.25);
  const leavers = Math.min(next.headcount, Math.round(next.headcount * leavingRate));

  const hiringPower = clamp((next.delivery + next.morale + next.tech) / 3 / 100, 0.1, 1.4);
  const hiringNeed = Math.max(0, plannedSize - (next.headcount - leavers));
  const hires = Math.round(Math.min(hiringNeed, Math.max(1, hiringNeed * 0.45 * hiringPower)));

  next.headcount = Math.max(1, next.headcount - leavers + hires);
  next.cumulativeLeavers += leavers;

  const recruited = buildTeam(hires, next.config.roleMix).map((member, idx) => ({
    ...member,
    id: `N-${next.monthIndex}-${String(idx + 1).padStart(3, "0")}`,
  }));
  const survivors = [...next.team];
  for (let i = 0; i < leavers; i += 1) {
    if (!survivors.length) break;
    const idx = Math.floor(Math.random() * survivors.length);
    survivors.splice(idx, 1);
  }
  next.team = [...survivors, ...recruited];

  const monthLabel = `${currentDate.year}-${String(currentDate.month).padStart(2, "0")}`;
  const eventSummary = events.map((e) => e.title).join(", ");

  next.logs = [
    {
      monthIndex: next.monthIndex,
      title: `${monthLabel} 월간 이벤트`,
      note: `이벤트: ${eventSummary} | 퇴사 ${leavers}명 / 채용 ${hires}명`,
      actions: actions.slice(0, 6),
    },
    ...next.logs,
  ].slice(0, 120);

  next.lastActions = actions.slice(0, 10);
  return next;
}

export default function Simulator() {
  const roleMixDefaults = Object.fromEntries(
    ROLE_KEYS.map((role) => [role, String(DEFAULT_ROLE_MIX[role] ?? 0)])
  );
  const [form, setForm] = useState({
    foundingYear: "2019",
    initialSize: "12",
    currentSize: "120",
    annualAttrition: "14",
    roadmapText:
      "2019-03: 클라우드 인프라 도입\n2020-09: CI/CD 전사 적용\n2022-05: 데이터 레이크 구축\n2024-02: AI 기반 운영 자동화",
    roleMix: roleMixDefaults,
  });
  const [sim, setSim] = useState(null);

  const currentDate = useMemo(() => {
    if (!sim) return null;
    return monthToDate(sim.config.foundingYear, sim.monthIndex);
  }, [sim]);

  const onChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };
  const onRoleMixChange = (role, value) => {
    setForm((prev) => ({
      ...prev,
      roleMix: {
        ...prev.roleMix,
        [role]: value,
      },
    }));
  };
  const roleMixSum = useMemo(
    () =>
      ROLE_KEYS.reduce((acc, role) => {
        const value = Number(form.roleMix?.[role] ?? 0);
        return acc + (Number.isFinite(value) ? clamp(value, 0, 100) : 0);
      }, 0),
    [form.roleMix]
  );

  const startSimulation = () => {
    setSim(createSimulation(form));
  };

  const nextMonth = () => {
    setSim((prev) => (prev ? runMonth(prev) : prev));
  };

  return (
    <main className="page">
      <header className="hero">
        <p className="eyebrow">Persona Decision Simulator</p>
        <h1>IT 회사 월간 시뮬레이터</h1>
        <p className="subtitle">
          설립 시점부터 1개월씩 진행하며, 이벤트마다 페르소나 기반 의사결정이 조직 상태를 바꿉니다.
        </p>
      </header>

      <section className="panel">
        <h2>초기 설정</h2>
        <div className="grid">
          <label>
            회사 설립 연도
            <input
              type="number"
              min="1980"
              max={TODAY.getFullYear()}
              value={form.foundingYear}
              onChange={(e) => onChange("foundingYear", e.target.value)}
            />
          </label>
          <label>
            초기 규모 (명)
            <input
              type="number"
              min="3"
              max="10000"
              value={form.initialSize}
              onChange={(e) => onChange("initialSize", e.target.value)}
            />
          </label>
          <label>
            현재 규모 목표 (명)
            <input
              type="number"
              min="3"
              max="100000"
              value={form.currentSize}
              onChange={(e) => onChange("currentSize", e.target.value)}
            />
          </label>
          <label>
            연 퇴사율 (%)
            <input
              type="number"
              min="0"
              max="70"
              value={form.annualAttrition}
              onChange={(e) => onChange("annualAttrition", e.target.value)}
            />
          </label>
        </div>

        <label className="roadmap">
          기간 별 기술 발전 내용
          <textarea
            rows={6}
            value={form.roadmapText}
            onChange={(e) => onChange("roadmapText", e.target.value)}
            placeholder="예시: 2021-06: MSA 전환\n또는 +18: 데이터 거버넌스 도입"
          />
        </label>
        <label className="roadmap">
          직업군 구성 비율 (%)
          <div className="roleGrid">
            {ROLE_KEYS.map((role) => (
              <label key={role} className="roleItem">
                {toRoleLabel(role)}
                <input
                  type="number"
                  min="0"
                  max="100"
                  value={form.roleMix?.[role] ?? "0"}
                  onChange={(e) => onRoleMixChange(role, e.target.value)}
                />
              </label>
            ))}
          </div>
          <span className="mixHint">
            현재 합계: {Math.round(roleMixSum)}% (합계가 100이 아니어도 자동 정규화됩니다)
          </span>
        </label>

        <div className="actions">
          <button type="button" onClick={startSimulation}>시뮬레이션 시작</button>
          <button type="button" onClick={nextMonth} disabled={!sim}>
            1개월 진행
          </button>
        </div>
      </section>

      <section className="stats">
        <article>
          <h3>현재 시점</h3>
          <p>{currentDate ? `${currentDate.year}-${String(currentDate.month).padStart(2, "0")}` : "-"}</p>
        </article>
        <article>
          <h3>구성원 수</h3>
          <p>{sim ? `${sim.headcount}명` : "-"}</p>
        </article>
        <article>
          <h3>사기</h3>
          <p>{sim ? sim.morale : "-"}</p>
        </article>
        <article>
          <h3>기술 성숙도</h3>
          <p>{sim ? sim.tech : "-"}</p>
        </article>
        <article>
          <h3>전달력</h3>
          <p>{sim ? sim.delivery : "-"}</p>
        </article>
        <article>
          <h3>누적 퇴사 인원</h3>
          <p>{sim ? `${sim.cumulativeLeavers}명` : "-"}</p>
        </article>
      </section>

      <section className="panel split">
        <div>
          <h2>월간 이벤트 로그</h2>
          {!sim && <p className="muted">시뮬레이션을 시작하면 월별 이벤트가 기록됩니다.</p>}
          <ul className="logList">
            {sim?.logs.map((log) => (
              <li key={`${log.monthIndex}-${log.title}`}>
                <p className="logTitle">{log.title}</p>
                <p className="logNote">{log.note}</p>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2>최근 의사결정</h2>
          {!sim && <p className="muted">이벤트 발생 시 페르소나별 행동이 표시됩니다.</p>}
          <ul className="decisionList">
            {sim?.lastActions.map((item, idx) => (
              <li key={`${item.memberId}-${idx}`}>
                <p>
                  <strong>{item.role}</strong> / {item.persona}
                </p>
                <p className="logNote">{item.action}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
