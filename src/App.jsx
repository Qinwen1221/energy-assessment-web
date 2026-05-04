import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CircleDollarSign,
  Download,
  FileText,
  Info,
  RotateCcw,
  Save,
  SlidersHorizontal,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const STORAGE_KEY = "energy-assessment-v1";

const defaultInputs = {
  projectName: "",
  province: "",
  location: "",
  techRoute: "全钒液流",
  powerMW: 100,
  capacityMWh: 400,
  vrfbRatio: 100,
  duration: 4,
  years: 20,
  landArea: 0,
  assessDate: new Date().toISOString().split("T")[0],
  assessor: "",
  costVrfb: 0.8,
  costVrfbFactoryCost: 0.65,
  costVrfbMarketPrice: 0.85,
  costLithium: 0.45,
  costLiBenchmark: 0.45,
  costPcsBoost: 0.15,
  costCivil: 0.12,
  costTransmission: 0.05,
  costOther: 0.08,
  irrFull: 8,
  irrCapital: 12,
  roi: 5.7,
  roe: 8,
  annualRevenue: 0.025,
  annualSubsidy: 0.005,
  annualEBITDA: 0.02,
  annualProfit: 0.005,
  policyLockYears: 10,
  postPolicyIRR: 4,
  policyType: "容量租赁+现货",
  subjective: [7, 7, 7, 7, 7, 7, 8, 7, 7, 7, 6, 6],
};

const subjectiveDimensions = [
  {
    category: "项目基础条件",
    name: "技术路线与应用场景匹配度",
    desc10: "技术路线与目标场景完全匹配，如全钒适配电网侧调峰 4h+。",
    desc1: "技术路线与应用场景存在明显偏差。",
    weight: 3,
  },
  {
    category: "项目基础条件",
    name: "装机规模与电网需求及政策规划匹配度",
    desc10: "规模处于当地政策鼓励区间，与区域电网调度需求高度吻合。",
    desc1: "明显不匹配，或超出当地消纳能力及规划指标。",
    weight: 3,
  },
  {
    category: "并网与接入条件",
    name: "接入方案技术可行性与经济性预判",
    desc10: "线路短，无需新建变电站，可利用现有间隔，送出费用低。",
    desc1: "需新建变电站或大规模电网改造，费用高。",
    weight: 2,
  },
  {
    category: "并网与接入条件",
    name: "区域电网消纳能力与规划支撑度评估",
    desc10: "区域为电网规划重点支持区域，变电站负载率低，消纳能力充足。",
    desc1: "电网严重受限，消纳或接入风险大。",
    weight: 2,
  },
  {
    category: "用地与规划条件",
    name: "政府供地与用地条件综合评判",
    desc10: "政府主动推荐地块，供地时间明确，征拆风险低。",
    desc1: "供地态度模糊，征拆或林地报批风险大。",
    weight: 2,
  },
  {
    category: "经济效益",
    name: "收益模式可持续性",
    desc10: "多元收益来源，收入结构稳健。",
    desc1: "单一收益来源，对政策依赖度高。",
    weight: 3,
  },
  {
    category: "经济效益",
    name: "特殊成本风险",
    desc10: "无额外强制要求，投资成本可控。",
    desc1: "政府附加条件较重，显著推高投资。",
    weight: 2,
  },
  {
    category: "政策与合规性",
    name: "政策持续性与兑现概率",
    desc10: "政策稳定性强，历史兑现率高。",
    desc1: "政策波动大，兑现存在明显不确定性。",
    weight: 3,
  },
  {
    category: "政策与合规性",
    name: "地方政府综合支持力度",
    desc10: "政府积极推动，专人对接，全程协调手续。",
    desc1: "支持弱或态度消极，存在推进阻力。",
    weight: 2,
  },
  {
    category: "风险与竞争评估",
    name: "项目落地综合难度",
    desc10: "落地条件成熟，无重大障碍，可按计划推进。",
    desc1: "需协调事项多，推进风险较大。",
    weight: 3,
  },
  {
    category: "风险与竞争评估",
    name: "竞争格局与获取概率",
    desc10: "公司具备明显竞争优势，获取概率高。",
    desc1: "竞争激烈，项目获取存在较高不确定性。",
    weight: 3,
  },
  {
    category: "战略价值",
    name: "省级/国家级示范项目申报潜力",
    desc10: "完全符合示范申报条件，成功概率高。",
    desc1: "不具备示范申报条件或成功概率低。",
    weight: 2,
  },
];

const totalSubjectiveWeight = subjectiveDimensions.reduce((sum, item) => sum + item.weight, 0);

const warningText = {
  green: "正常",
  yellow: "轻度低于市场",
  orange: "明显低于市场",
  red: "严重压价",
};

const tabs = [
  { id: "basic", label: "基础+收益", icon: FileText },
  { id: "cost", label: "成本录入", icon: CircleDollarSign },
  { id: "subjective", label: "主观评分", icon: SlidersHorizontal },
  { id: "result", label: "评估结果", icon: BarChart3 },
];

const revenueFields = [
  { key: "irrFull", label: "IRR 全投资税后", unit: "%", hint: "≥10 优秀，≥8 良好", weight: 12 },
  { key: "irrCapital", label: "IRR 资本金税后", unit: "%", hint: "≥14 优秀，≥12 良好", weight: 7 },
  { key: "roi", label: "ROI 投资回报率", unit: "%", hint: "年净利 / 总投资", weight: 10 },
  { key: "roe", label: "ROE 净资产收益率", unit: "%", hint: "辅助参考", weight: 3 },
  { key: "annualRevenue", label: "年运营收益", unit: "元/Wh/年", hint: "≥0.025 良好", weight: 4 },
  { key: "annualSubsidy", label: "年均补贴", unit: "元/Wh/年", hint: "无补贴填 0", weight: 2 },
  { key: "annualEBITDA", label: "年 EBITDA", unit: "元/Wh/年", hint: "≥0.020 良好", weight: 5 },
  { key: "annualProfit", label: "年净利润", unit: "元/Wh/年", hint: "≥0.005 良好", weight: 3 },
  { key: "policyLockYears", label: "政策锁定年限", unit: "年", hint: "≥10 年为佳", weight: 5 },
  { key: "postPolicyIRR", label: "政策到期后预计 IRR", unit: "%", hint: "REITs 参考", weight: "-" },
];

function scoreByThreshold(value, levels) {
  for (const [threshold, score] of levels) {
    if (value >= threshold) return score;
  }
  return levels.at(-1)[1];
}

function costLowScore(value, levels) {
  for (const [threshold, score] of levels) {
    if (value <= threshold) return score;
  }
  return levels.at(-1)[1];
}

function safeNumber(value) {
  const next = Number(value);
  return Number.isFinite(next) ? next : 0;
}

function loadSavedInputs() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultInputs;
    const parsed = JSON.parse(saved);
    return { ...defaultInputs, ...parsed, subjective: parsed.subjective || defaultInputs.subjective };
  } catch {
    return defaultInputs;
  }
}

function calculate(inputs) {
  const vrfbRatio = Math.max(0, Math.min(100, safeNumber(inputs.vrfbRatio)));
  const vrfbCapacity = inputs.capacityMWh * vrfbRatio / 100;
  const liCapacity = inputs.capacityMWh * (100 - vrfbRatio) / 100;
  const totalCostPerWh =
    inputs.costVrfb * (vrfbRatio / 100) +
    inputs.costLithium * ((100 - vrfbRatio) / 100) +
    inputs.costPcsBoost +
    inputs.costCivil +
    inputs.costTransmission +
    inputs.costOther;
  const totalInvestmentWan = totalCostPerWh * inputs.capacityMWh * 100;
  const totalInvestmentYi = totalInvestmentWan / 10000;
  const vrfbMargin = inputs.costVrfb - inputs.costVrfbFactoryCost;
  const vrfbMarginRate =
    inputs.costVrfbFactoryCost > 0 ? (vrfbMargin / inputs.costVrfbFactoryCost) * 100 : 0;
  const vrfbVsMarket = inputs.costVrfb - inputs.costVrfbMarketPrice;
  const factoryProfit = vrfbMargin * vrfbCapacity * 100;
  const scoreVrfbMargin = scoreByThreshold(vrfbMarginRate, [[30, 100], [20, 85], [10, 70], [5, 50], [-Infinity, 30]]);
  const scoreVrfbVsMarket =
    vrfbVsMarket >= 0 ? 100 : vrfbVsMarket >= -0.05 ? 80 : vrfbVsMarket >= -0.1 ? 60 : vrfbVsMarket >= -0.2 ? 40 : 20;
  const liDeviation =
    inputs.costLithium > 0 && liCapacity > 0 ? ((inputs.costLithium - inputs.costLiBenchmark) / inputs.costLiBenchmark) * 100 : 0;
  const scoreLi =
    liCapacity <= 0 ? null : liDeviation <= 0 ? 100 : liDeviation <= 5 ? 85 : liDeviation <= 10 ? 70 : liDeviation <= 20 ? 50 : 30;
  const scorePcs = costLowScore(inputs.costPcsBoost, [[0.1, 100], [0.13, 85], [0.15, 70], [0.18, 50], [Infinity, 30]]);
  const scoreCivil = costLowScore(inputs.costCivil, [[0.08, 100], [0.1, 85], [0.13, 70], [0.16, 50], [Infinity, 30]]);
  const scoreTrans = costLowScore(inputs.costTransmission, [[0.02, 100], [0.04, 85], [0.06, 70], [0.08, 50], [Infinity, 30]]);
  const scoreOther = costLowScore(inputs.costOther, [[0.05, 100], [0.08, 85], [0.1, 70], [0.13, 50], [Infinity, 30]]);
  const scoreIRR = scoreByThreshold(inputs.irrFull, [[10, 100], [8, 85], [6, 70], [4, 50], [-Infinity, 30]]);
  const scoreIRRCap = scoreByThreshold(inputs.irrCapital, [[14, 100], [12, 85], [10, 70], [7, 50], [-Infinity, 30]]);
  const scoreROI = scoreByThreshold(inputs.roi, [[8, 100], [6, 85], [4, 70], [2.5, 50], [-Infinity, 30]]);
  const scoreROE = scoreByThreshold(inputs.roe, [[12, 100], [8, 85], [5, 70], [3, 50], [-Infinity, 30]]);
  const scoreRevenue = scoreByThreshold(inputs.annualRevenue, [[0.035, 100], [0.025, 85], [0.018, 70], [0.012, 50], [-Infinity, 30]]);
  const scoreSubsidy = scoreByThreshold(inputs.annualSubsidy, [[0.008, 100], [0.005, 80], [0.002, 60], [0.000001, 40], [-Infinity, 20]]);
  const scoreEBITDA = scoreByThreshold(inputs.annualEBITDA, [[0.03, 100], [0.02, 85], [0.015, 70], [0.01, 50], [-Infinity, 30]]);
  const scoreProfit = scoreByThreshold(inputs.annualProfit, [[0.008, 100], [0.005, 85], [0.003, 70], [0.001, 50], [-Infinity, 30]]);
  const scorePolicy = scoreByThreshold(inputs.policyLockYears, [[15, 100], [10, 85], [7, 65], [5, 45], [-Infinity, 25]]);

  const objectiveItems = [
    { name: "IRR 全投资", score: scoreIRR, weight: 12 },
    { name: "IRR 资本金", score: scoreIRRCap, weight: 7 },
    { name: "ROI", score: scoreROI, weight: 10 },
    { name: "ROE", score: scoreROE, weight: 3 },
    { name: "全钒毛利率", score: scoreVrfbMargin, weight: 5 },
    { name: "全钒 vs 市场", score: scoreVrfbVsMarket, weight: 3 },
    { name: "PCS 及升压", score: scorePcs, weight: 3 },
    { name: "土建工程", score: scoreCivil, weight: 3 },
    { name: "送出线路", score: scoreTrans, weight: 3 },
    { name: "前期及其他", score: scoreOther, weight: 3 },
    { name: "年运营收益", score: scoreRevenue, weight: 4 },
    { name: "年补贴", score: scoreSubsidy, weight: 2 },
    { name: "年 EBITDA", score: scoreEBITDA, weight: 5 },
    { name: "年净利润", score: scoreProfit, weight: 3 },
    { name: "政策锁定", score: scorePolicy, weight: 5 },
  ];
  if (scoreLi !== null) objectiveItems.push({ name: "锂电 vs 基准", score: scoreLi, weight: 3 });

  const totalObjWeight = objectiveItems.reduce((sum, item) => sum + item.weight, 0);
  const objectiveScore = objectiveItems.reduce((sum, item) => sum + item.score * item.weight, 0) / totalObjWeight * 0.7;
  const subjectiveWeighted = inputs.subjective.reduce(
    (sum, value, index) => sum + value * subjectiveDimensions[index].weight,
    0,
  );
  const subjectiveScore = subjectiveWeighted / totalSubjectiveWeight * 3;
  const totalScore = objectiveScore + subjectiveScore;
  const grade = totalScore >= 85 ? "A" : totalScore >= 70 ? "B" : totalScore >= 55 ? "C" : totalScore >= 40 ? "D" : "E";
  const reitsEligible = totalInvestmentYi >= 10;

  const classA =
    scoreByThreshold(inputs.irrFull, [[10, 100], [8, 80], [6, 50], [-Infinity, 25]]) * 0.25 +
    scoreByThreshold(inputs.policyLockYears, [[15, 100], [10, 80], [7, 50], [-Infinity, 25]]) * 0.25 +
    scoreByThreshold(totalInvestmentYi, [[15, 100], [10, 80], [7, 50], [-Infinity, 25]]) * 0.2 +
    scoreByThreshold(inputs.postPolicyIRR, [[5, 100], [4, 80], [2, 50], [-Infinity, 25]]) * 0.15 +
    scoreByThreshold(inputs.subjective[5], [[8, 100], [6, 70], [4, 40], [-Infinity, 20]]) * 0.15;
  const classApass = inputs.irrFull >= 8 && inputs.policyLockYears >= 10 && reitsEligible;
  const classB =
    scoreByThreshold(scoreEBITDA, [[85, 100], [70, 80], [50, 55], [-Infinity, 30]]) * 0.25 +
    scoreByThreshold(inputs.subjective[5], [[8, 100], [6, 70], [4, 40], [-Infinity, 20]]) * 0.2 +
    scoreByThreshold(inputs.irrCapital, [[12, 100], [10, 80], [7, 55], [-Infinity, 30]]) * 0.25 +
    scoreByThreshold(inputs.subjective[7], [[7, 100], [5, 65], [-Infinity, 30]]) * 0.15 +
    scoreByThreshold(scoreProfit, [[85, 100], [70, 75], [50, 50], [-Infinity, 25]]) * 0.15;
  const classC =
    scoreByThreshold(vrfbCapacity, [[200, 100], [100, 75], [50, 45], [-Infinity, 20]]) * 0.3 +
    scoreVrfbMargin * 0.3 +
    scoreByThreshold(vrfbRatio, [[80, 100], [60, 75], [40, 45], [-Infinity, 20]]) * 0.2 +
    scoreByThreshold(inputs.subjective[9], [[7, 100], [5, 65], [-Infinity, 30]]) * 0.2;
  const classD =
    scoreByThreshold(inputs.subjective[11], [[8, 100], [6, 65], [-Infinity, 30]]) * 0.35 +
    scoreByThreshold(inputs.subjective[8], [[7, 100], [5, 65], [-Infinity, 30]]) * 0.25 +
    scoreByThreshold(inputs.subjective[0], [[7, 100], [5, 65], [-Infinity, 30]]) * 0.2 +
    scoreByThreshold(inputs.subjective[10], [[6, 100], [4, 60], [-Infinity, 25]]) * 0.2;
  const classE =
    scoreByThreshold(inputs.subjective[11], [[8, 100], [6, 60], [-Infinity, 25]]) * 0.3 +
    (inputs.policyLockYears >= 10 && inputs.subjective[8] >= 7 ? 100 : inputs.policyLockYears >= 7 && inputs.subjective[8] >= 5 ? 60 : 25) * 0.3 +
    scoreByThreshold(inputs.irrFull, [[6, 100], [4, 60], [-Infinity, 25]]) * 0.25 +
    scoreByThreshold(inputs.subjective[10], [[6, 100], [4, 60], [-Infinity, 25]]) * 0.15;

  const classes = [
    { key: "A", name: "A 类 资本化 REITs 计划型", score: classA, pass: classApass },
    { key: "B", name: "B 类 长期自持运营型", score: classB, pass: true },
    { key: "C", name: "C 类 设备带动型", score: classC, pass: true },
    { key: "D", name: "D 类 战略布局型", score: classD, pass: true },
    { key: "E", name: "E 类 放弃建设/转让路线", score: classE, pass: true },
  ];
  const recommended = [...classes].sort((a, b) => b.score - a.score).find((item) => item.pass && item.score >= 60);
  const radarData = [
    { dim: "项目收益", score: Math.min(100, (scoreIRR + scoreROI) / 2) },
    { dim: "成本合理", score: Math.min(100, (scorePcs + scoreCivil + scoreTrans + scoreOther) / 4) },
    { dim: "设备利润", score: scoreVrfbMargin },
    { dim: "运营质量", score: Math.min(100, (scoreEBITDA + scoreRevenue) / 2) },
    { dim: "政策稳定", score: scorePolicy },
    { dim: "主观综合", score: subjectiveScore / 30 * 100 },
  ];
  const equipWarning =
    vrfbVsMarket >= 0 ? "green" : vrfbVsMarket >= -0.05 ? "yellow" : vrfbVsMarket >= -0.1 ? "orange" : "red";
  const completeness = [
    inputs.projectName,
    inputs.province,
    inputs.location,
    inputs.powerMW > 0,
    inputs.capacityMWh > 0,
    inputs.costVrfb > 0,
    inputs.irrFull > 0,
    inputs.annualEBITDA > 0,
    inputs.policyLockYears > 0,
    inputs.subjective.every((score) => score > 0),
  ].filter(Boolean).length / 10 * 100;

  return {
    vrfbCapacity,
    liCapacity,
    totalCostPerWh,
    totalInvestmentWan,
    totalInvestmentYi,
    vrfbMarginRate,
    vrfbVsMarket,
    factoryProfit,
    liDeviation,
    objectiveItems,
    objectiveScore,
    subjectiveScore,
    totalScore,
    grade,
    classes,
    recommended,
    reitsEligible,
    radarData,
    equipWarning,
    completeness,
  };
}

function NumberField({ input, value, onChange }) {
  return (
    <label className="field">
      <span>{input.label}</span>
      <div className="input-row">
        <input
          type="number"
          step={input.step || "any"}
          value={value}
          onChange={(event) => onChange(safeNumber(event.target.value))}
        />
        {input.unit && <em>{input.unit}</em>}
      </div>
      {input.hint && <small>{input.hint}</small>}
    </label>
  );
}

function TextField({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function MetricCard({ label, value, detail }) {
  return (
    <div className="metric-card">
      <span>{label}</span>
      <strong>{value}</strong>
      {detail && <small>{detail}</small>}
    </div>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState("basic");
  const [inputs, setInputs] = useState(loadSavedInputs);
  const [savedAt, setSavedAt] = useState("");
  const calc = useMemo(() => calculate(inputs), [inputs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(inputs));
    setSavedAt(new Date().toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" }));
  }, [inputs]);

  const updateInput = (key, value) => {
    setInputs((previous) => ({ ...previous, [key]: value }));
  };

  const updateSubjective = (index, value) => {
    setInputs((previous) => {
      const subjective = [...previous.subjective];
      subjective[index] = Math.max(1, Math.min(10, safeNumber(value)));
      return { ...previous, subjective };
    });
  };

  const resetForm = () => {
    if (!window.confirm("确认清空当前填写内容并恢复默认值？")) return;
    setInputs(defaultInputs);
    localStorage.removeItem(STORAGE_KEY);
    setActiveTab("basic");
  };

  const exportPdf = () => {
    setActiveTab("result");
    window.setTimeout(() => window.print(), 180);
  };

  return (
    <main className="app-shell">
      <section className="hero no-print">
        <div>
          <span className="version">V5.0 静态版</span>
          <h1>储能路线综合评估测算</h1>
          <p>六大成本分类 · 五类路线适配 · 双视角设备评分 · 手机电脑同表填写</p>
        </div>
        <div className="hero-actions">
          <button className="secondary-button" type="button" onClick={resetForm}>
            <RotateCcw size={16} />
            清空重填
          </button>
          <button className="primary-button" type="button" onClick={exportPdf}>
            <Download size={16} />
            导出 PDF
          </button>
        </div>
      </section>

      <section className="status-bar no-print">
        <div>
          <Save size={16} />
          <span>{savedAt ? `已自动保存到本机浏览器 ${savedAt}` : "本页会自动保存到本机浏览器"}</span>
        </div>
        <div>
          <Info size={16} />
          <span>信息完整度 {calc.completeness.toFixed(0)}%</span>
        </div>
      </section>

      <nav className="tabs no-print" aria-label="评估步骤">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              className={activeTab === tab.id ? "active" : ""}
              onClick={() => setActiveTab(tab.id)}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </nav>

      <section className="workspace">
        {activeTab === "basic" && <BasicPanel inputs={inputs} updateInput={updateInput} />}
        {activeTab === "cost" && <CostPanel inputs={inputs} updateInput={updateInput} calc={calc} />}
        {activeTab === "subjective" && (
          <SubjectivePanel inputs={inputs} updateSubjective={updateSubjective} />
        )}
        {activeTab === "result" && <ResultPanel inputs={inputs} calc={calc} />}
      </section>

      <PrintReport inputs={inputs} calc={calc} />
    </main>
  );
}

function BasicPanel({ inputs, updateInput }) {
  return (
    <div className="panel-stack">
      <section className="notice">
        <Info size={18} />
        <span>
          信息完整度越高，评估结果越可靠。建议至少填写项目名称、省份、容量、成本、IRR 和政策年限。
        </span>
      </section>

      <section className="card">
        <h2>项目基础信息</h2>
        <div className="form-grid">
          <TextField label="项目名称 *" value={inputs.projectName} onChange={(value) => updateInput("projectName", value)} placeholder="例如：山东 XX 储能电站" />
          <TextField label="所在省份 *" value={inputs.province} onChange={(value) => updateInput("province", value)} />
          <TextField label="详细位置" value={inputs.location} onChange={(value) => updateInput("location", value)} />
          <TextField label="技术路线" value={inputs.techRoute} onChange={(value) => updateInput("techRoute", value)} />
          <NumberField input={{ label: "装机功率", unit: "MW" }} value={inputs.powerMW} onChange={(value) => updateInput("powerMW", value)} />
          <NumberField input={{ label: "装机容量", unit: "MWh" }} value={inputs.capacityMWh} onChange={(value) => updateInput("capacityMWh", value)} />
          <NumberField input={{ label: "全钒容量占比", unit: "%", hint: `锂电占比自动为 ${100 - inputs.vrfbRatio}%` }} value={inputs.vrfbRatio} onChange={(value) => updateInput("vrfbRatio", Math.max(0, Math.min(100, value)))} />
          <NumberField input={{ label: "储能时长", unit: "h" }} value={inputs.duration} onChange={(value) => updateInput("duration", value)} />
          <NumberField input={{ label: "运营年限", unit: "年" }} value={inputs.years} onChange={(value) => updateInput("years", value)} />
          <NumberField input={{ label: "占地面积", unit: "亩", hint: "仅记录，不参与评分" }} value={inputs.landArea} onChange={(value) => updateInput("landArea", value)} />
          <TextField label="评估日期" type="date" value={inputs.assessDate} onChange={(value) => updateInput("assessDate", value)} />
          <TextField label="填表人" value={inputs.assessor} onChange={(value) => updateInput("assessor", value)} placeholder="姓名或部门" />
        </div>
      </section>

      <section className="card">
        <h2>收益指标</h2>
        <div className="form-grid">
          {revenueFields.map((field) => (
            <NumberField
              key={field.key}
              input={{ ...field, label: `${field.label}${field.weight !== "-" ? ` [${field.weight}%]` : ""}` }}
              value={inputs[field.key]}
              onChange={(value) => updateInput(field.key, value)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

function CostPanel({ inputs, updateInput, calc }) {
  return (
    <div className="panel-stack">
      <section className="card">
        <h2>大类 1：储能设备-全钒液流（自供）</h2>
        <p className="card-copy">包含电堆系统、电解液、电池 BMS、设备安装调试。采用工厂毛利和市场价格双视角评分。</p>
        <div className="form-grid three">
          <NumberField input={{ label: "项目设备定价", unit: "元/Wh", hint: "参考 0.70-1.40" }} value={inputs.costVrfb} onChange={(value) => updateInput("costVrfb", value)} />
          <NumberField input={{ label: "工厂内部成本", unit: "元/Wh" }} value={inputs.costVrfbFactoryCost} onChange={(value) => updateInput("costVrfbFactoryCost", value)} />
          <NumberField input={{ label: "行业合理市场价", unit: "元/Wh" }} value={inputs.costVrfbMarketPrice} onChange={(value) => updateInput("costVrfbMarketPrice", value)} />
        </div>
        <div className={`warning-strip ${calc.equipWarning}`}>
          <MetricCard label="工厂毛利率" value={`${calc.vrfbMarginRate.toFixed(1)}%`} />
          <MetricCard label="vs 市场差额" value={`${calc.vrfbVsMarket >= 0 ? "+" : ""}${calc.vrfbVsMarket.toFixed(3)}`} />
          <MetricCard label="工厂利润" value={`${calc.factoryProfit.toFixed(0)} 万元`} detail={warningText[calc.equipWarning]} />
        </div>
      </section>

      {inputs.vrfbRatio < 100 && (
        <section className="card">
          <h2>大类 2：储能设备-锂电（外采）</h2>
          <p className="card-copy">包含磷酸铁锂电芯、PACK、电池 BMS、预制舱。与行业基准价对标评分。</p>
          <div className="form-grid">
            <NumberField input={{ label: "项目锂电价格", unit: "元/Wh", hint: "参考 0.35-0.60" }} value={inputs.costLithium} onChange={(value) => updateInput("costLithium", value)} />
            <NumberField input={{ label: "行业基准价", unit: "元/Wh" }} value={inputs.costLiBenchmark} onChange={(value) => updateInput("costLiBenchmark", value)} />
          </div>
          <p className="inline-result">偏差 {calc.liDeviation.toFixed(1)}%，锂电容量 {calc.liCapacity.toFixed(0)} MWh</p>
        </section>
      )}

      <section className="card">
        <h2>其他成本大类</h2>
        <div className="form-grid">
          <NumberField input={{ label: "PCS 及升压设备 [3%]", unit: "元/Wh", hint: "参考 0.10-0.20，基准 0.15" }} value={inputs.costPcsBoost} onChange={(value) => updateInput("costPcsBoost", value)} />
          <NumberField input={{ label: "土建及安装工程 [3%]", unit: "元/Wh", hint: "参考 0.08-0.18，基准 0.13" }} value={inputs.costCivil} onChange={(value) => updateInput("costCivil", value)} />
          <NumberField input={{ label: "送出线路工程 [3%]", unit: "元/Wh", hint: "参考 0.01-0.10，基准 0.05" }} value={inputs.costTransmission} onChange={(value) => updateInput("costTransmission", value)} />
          <NumberField input={{ label: "前期及其他费用 [3%]", unit: "元/Wh", hint: "参考 0.05-0.15，基准 0.10" }} value={inputs.costOther} onChange={(value) => updateInput("costOther", value)} />
        </div>
      </section>

      <section className="summary-card">
        <h2>成本汇总</h2>
        <div className="metric-grid">
          <MetricCard label="综合单瓦时造价" value={calc.totalCostPerWh.toFixed(3)} detail="元/Wh" />
          <MetricCard label="项目总投资" value={calc.totalInvestmentYi.toFixed(2)} detail={calc.reitsEligible ? "亿元，满足 REITs 门槛" : "亿元，暂未满足 10 亿元门槛"} />
          <MetricCard label="全钒容量" value={calc.vrfbCapacity.toFixed(0)} detail="MWh" />
          <MetricCard label="锂电容量" value={calc.liCapacity.toFixed(0)} detail="MWh" />
        </div>
      </section>
    </div>
  );
}

function SubjectivePanel({ inputs, updateSubjective }) {
  return (
    <div className="panel-stack">
      <section className="notice amber">
        <AlertTriangle size={18} />
        <span>每项 1-10 分。请参照 10 分和 1 分标准据实评判，主观评分占总分 30%。</span>
      </section>
      {subjectiveDimensions.map((dimension, index) => (
        <section className="score-card" key={dimension.name}>
          <div className="score-heading">
            <div>
              <span>{dimension.category} · 权重 {dimension.weight}/{totalSubjectiveWeight}</span>
              <h2>{index + 1}. {dimension.name}</h2>
            </div>
            <strong>{inputs.subjective[index]}</strong>
          </div>
          <div className="score-standards">
            <p><b>10 分</b>{dimension.desc10}</p>
            <p><b>1 分</b>{dimension.desc1}</p>
          </div>
          <input
            type="range"
            min="1"
            max="10"
            value={inputs.subjective[index]}
            onChange={(event) => updateSubjective(index, event.target.value)}
          />
        </section>
      ))}
    </div>
  );
}

function ResultPanel({ inputs, calc }) {
  return (
    <div className="panel-stack">
      <section className="result-hero">
        <div>
          <span>综合评分</span>
          <strong>{calc.totalScore.toFixed(1)}</strong>
        </div>
        <div>
          <span>评级</span>
          <strong>{calc.grade} 级</strong>
        </div>
        <p>客观 {calc.objectiveScore.toFixed(1)}/70 + 主观 {calc.subjectiveScore.toFixed(1)}/30</p>
      </section>

      <section className="card accent">
        <h2>推荐路线分类</h2>
        {calc.recommended ? (
          <p className="recommendation">{calc.recommended.name}，适配得分 {calc.recommended.score.toFixed(0)} 分</p>
        ) : (
          <p className="card-copy">暂无明确推荐，建议补充信息后重新评估。</p>
        )}
      </section>

      <section className="chart-grid">
        <div className="card">
          <h2>五类路线适配度</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={calc.classes} layout="vertical" margin={{ left: 0, right: 12, top: 8, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="key" tick={{ fontSize: 12 }} width={28} />
                <Tooltip formatter={(value) => `${value.toFixed(1)} 分`} labelFormatter={(_, data) => data?.[0]?.payload?.name || ""} />
                <Bar dataKey="score" radius={[0, 6, 6, 0]}>
                  {calc.classes.map((item) => (
                    <Cell key={item.key} fill={item.score >= 75 ? "#0f9f6e" : item.score >= 55 ? "#2563eb" : "#94a3b8"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card">
          <h2>能力雷达图</h2>
          <div className="chart-box">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={calc.radarData}>
                <PolarGrid />
                <PolarAngleAxis dataKey="dim" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={{ fontSize: 9 }} />
                <Radar dataKey="score" stroke="#4f46e5" fill="#4f46e5" fillOpacity={0.28} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      <section className="card">
        <h2>客观指标明细</h2>
        <div className="score-list">
          {calc.objectiveItems.map((item) => (
            <div className="score-row" key={item.name}>
              <span>{item.name}</span>
              <div><i style={{ width: `${item.score}%` }} /></div>
              <strong>{item.score.toFixed(0)}</strong>
              <em>{item.weight}%</em>
            </div>
          ))}
        </div>
      </section>

      <section className={`notice ${calc.equipWarning}`}>
        <AlertTriangle size={18} />
        <span>
          全钒设备定价预警：{warningText[calc.equipWarning]}
          {calc.vrfbVsMarket < 0 ? `，低于市场价 ${Math.abs(calc.vrfbVsMarket).toFixed(3)} 元/Wh。` : "。"}
        </span>
      </section>
    </div>
  );
}

function PrintReport({ inputs, calc }) {
  return (
    <article className="print-report">
      <header>
        <h1>储能路线综合评估报告</h1>
        <p>{inputs.projectName || "未命名项目"} · {inputs.assessDate} · {inputs.assessor || "未填写填表人"}</p>
      </header>

      <section>
        <h2>项目摘要</h2>
        <div className="print-grid">
          <span>所在省份：{inputs.province || "-"}</span>
          <span>详细位置：{inputs.location || "-"}</span>
          <span>技术路线：{inputs.techRoute}</span>
          <span>功率/容量：{inputs.powerMW} MW / {inputs.capacityMWh} MWh</span>
          <span>全钒占比：{inputs.vrfbRatio}%</span>
          <span>储能时长：{inputs.duration} h</span>
        </div>
      </section>

      <section>
        <h2>核心结果</h2>
        <div className="print-grid">
          <span>综合评分：{calc.totalScore.toFixed(1)}</span>
          <span>评级：{calc.grade} 级</span>
          <span>推荐路线：{calc.recommended ? calc.recommended.name : "暂无明确推荐"}</span>
          <span>综合造价：{calc.totalCostPerWh.toFixed(3)} 元/Wh</span>
          <span>总投资：{calc.totalInvestmentYi.toFixed(2)} 亿元</span>
          <span>设备预警：{warningText[calc.equipWarning]}</span>
        </div>
      </section>

      <section>
        <h2>收益与成本</h2>
        <div className="print-grid">
          <span>IRR 全投资：{inputs.irrFull}%</span>
          <span>IRR 资本金：{inputs.irrCapital}%</span>
          <span>ROI：{inputs.roi}%</span>
          <span>年 EBITDA：{inputs.annualEBITDA} 元/Wh/年</span>
          <span>全钒设备定价：{inputs.costVrfb} 元/Wh</span>
          <span>PCS 及升压：{inputs.costPcsBoost} 元/Wh</span>
          <span>土建安装：{inputs.costCivil} 元/Wh</span>
          <span>送出线路：{inputs.costTransmission} 元/Wh</span>
        </div>
      </section>

      <section>
        <h2>主观评分摘要</h2>
        <table>
          <tbody>
            {subjectiveDimensions.map((dimension, index) => (
              <tr key={dimension.name}>
                <td>{index + 1}. {dimension.name}</td>
                <td>{inputs.subjective[index]} 分</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </article>
  );
}
