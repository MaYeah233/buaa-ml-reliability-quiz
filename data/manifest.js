window.QUIZ_META = {
  title: "《可靠性中的机器学习》刷题系统",
  subtitle: "605题离线公式版 · 卷面参考答案 v2（GitHub: abinacruellaz-dot）+ 补漏 + 学生A/B小测",
  v2Repo: {
    name: "abinacruellaz-dot/reliability-ml-exam-answers",
    label: "可靠性中的机器学习：考试复习卷面参考答案 v2",
    url: "https://github.com/abinacruellaz-dot/reliability-ml-exam-answers"
  },
  lessons: [
    { id: "1", name: "第1次课 · 课程导论与可靠性", short: "第1讲" },
    { id: "2", name: "第2次课 · CNN、时序与自编码器", short: "第2讲" },
    { id: "3", name: "第3次课 · CNN/LSTM可靠性应用", short: "第3讲" },
    { id: "4", name: "第4次课 · 迁移、生成与图模型", short: "第4讲" },
    { id: "5", name: "第5次课 · 时空模型、小样本与因果", short: "第5讲" },
    { id: "6", name: "第6次课 · 强化学习、UQ与PINN", short: "第6讲" },
    { id: "7", name: "第7次课 · AI for Reliability公开课", short: "第7讲" },
    { id: "8", name: "第8次课 · 注意力、Transformer与LLM", short: "第8讲" }
  ],
  sources: [
    { id: "v2", name: "卷面参考答案 v2（GitHub: abinacruellaz-dot）", short: "卷面答案v2" },
    { id: "supp", name: "补漏练习（29题）", short: "补漏练习" },
    { id: "stuA-pre", name: "学生A · 课前小测", short: "学生A·课前" },
    { id: "stuA-post", name: "学生A · 课后小测", short: "学生A·课后" },
    { id: "stuB-pre", name: "学生B · 课前小测", short: "学生B·课前" },
    { id: "stuB-post", name: "学生B · 课后小测", short: "学生B·课后" }
  ],
  types: [
    { id: "judge", name: "判断题" },
    { id: "single", name: "单选题" },
    { id: "multi", name: "多选题" },
    { id: "concept", name: "简答与讨论" },
    { id: "calc", name: "计算解析" }
  ]
};

window.QUIZ_QUESTIONS = [];
window.QUIZ_AI_REFS = {};
