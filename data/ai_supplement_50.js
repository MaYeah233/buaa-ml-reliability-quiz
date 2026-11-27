/**
 * 50 道原资料未提供答案题目的 AI 补充参考答案与解析（基于第6讲、第8讲 10 份课程 PPT）
 * 注意：仅作对照参考，作答提交时采用蓝色不计分提醒，不计入正确率与错题本
 */
(function () {
  "use strict";

  function tex(expr) {
    return '<span class="latex" data-display="false" data-tex="' + expr.replace(/"/g, "&quot;") + '">' + expr + "</span>";
  }

  window.QUIZ_AI_REFS = {
    // ==================== KP6-2: Q-learning 到 DQN ====================
    "ml_L6_130": {
      answer: "B",
      pptRef: "第6讲 KP6-2《Q-learning到DQN》P10–P11",
      explanationHtml: "表格型 Q-learning 受限于枚举表格容量，无法直接覆盖连续高维状态且难以在相似状态间共享信息；DQN 用神经网络近似动作价值函数 " + tex("Q(s,a;\\theta)") + "，可直接接收连续/高维状态向量并通过参数共享实现状态泛化（但不具备全局收敛保证，也需探索且仍存在过估计偏差）。"
    },
    "ml_L6_131": {
      answer: "B",
      pptRef: "第6讲 KP6-2《Q-learning到DQN》P12",
      explanationHtml: "当状态转移到真正终止状态（" + tex("d=1") + "）时，不存在后继状态未来回报，TD 目标只保留即时奖励 " + tex("y=r") + "（化简标准式）。<br><strong>数学等价提示：</strong>选项 A 所写统一指示公式 " + tex("y=r+\\gamma(1-d)\\max_{a'}Q(s',a';\\theta^-)") + " 在代入 " + tex("d=1") + " 后同样化简为 " + tex("y=r") + "，二者在 " + tex("d=1") + " 时结果等价，选择题通常对应直接给出的终止简写 " + tex("y=r") + "。"
    },
    "ml_L6_132": {
      answer: ["A", "B", "C"],
      pptRef: "第6讲 KP6-2《Q-learning到DQN》P14–P15",
      explanationHtml: "A、B、C 均符合 PPT 对目标网络同步周期 " + tex("C") + " 权衡的阐述（过频 " + tex("C") + " 太小削弱稳定性，过慢 " + tex("C") + " 太大导致使用滞后估计，实践中常在数百到数千步内结合验证曲线调整）。D 错：" + tex("C=1") + " 等于每步同步，会失去目标网络固定目标的作用（目标漂移）。"
    },
    "ml_L6_133": {
      answer: ["A", "B", "C"],
      pptRef: "第6讲 KP6-2《Q-learning到DQN》P6–P7",
      explanationHtml: "时序差分（TD）无需等待完整回合即可每步用真实转移与后继状态估计自举更新，是 Bellman 递推关系的采样估计，故 A、B、C 正确。D 错：TD 目标使用估计的后继价值（自举），存在估计偏差（完整真实累计回报对应蒙特卡洛方法）。"
    },
    "ml_L6_134": {
      answer: false,
      pptRef: "第6讲 KP6-2《Q-learning到DQN》P12–P13",
      explanationHtml: "错误。连续交互样本存在强时间相关性，按时间顺序依次训练会破坏小批样本近似独立同分布假设；DQN 引入经验回放池正是为了<strong>随机打乱抽样</strong>历史转移样本以去相关并提高样本复用率。"
    },

    // ==================== KP6-3: 策略梯度与 PPO ====================
    "ml_L6_135": {
      answer: "B",
      pptRef: "第6讲 KP6-3《策略梯度与PPO》P12–P14",
      explanationHtml: "PPO 通过对新旧策略概率比 " + tex("r_t(\\theta)") + " 施加裁剪（clipped objective），限制单次策略更新幅度，避免步幅过大导致性能突降；PPO 仍属于同策略算法、不替代价值网络，也不能消除全部梯度偏差。"
    },
    "ml_L6_136": {
      answer: "B",
      pptRef: "第6讲 KP6-3《策略梯度与PPO》P15",
      explanationHtml: "PPT 常见问题②明确指出：熵奖励系数设为 0 时，策略分布会过早收窄（过早趋于确定性），导致智能体探索不足；通常需保留较小熵系数维持探索。"
    },
    "ml_L6_137": {
      answer: ["A", "B", "C"],
      pptRef: "第6讲 KP6-3《策略梯度与PPO》P15",
      explanationHtml: "PPO 训练流程为：用旧策略采样轨迹（A）→ 由价值网络及 GAE 估计优势函数（B）→ 基于裁剪目标开展多轮小批更新（C）→ 新策略转正并丢弃旧样本重新采样。D 错：PPO 为同策略算法，数据“用完即弃”，不可长期无限复用。"
    },
    "ml_L6_138": {
      answer: ["A", "B", "D"],
      pptRef: "第6讲 KP6-3《策略梯度与PPO》P14–P15",
      explanationHtml: "A、B、D 正确概括了 PPO 裁剪机制、按批零均值单位方差标准化优势估计提升稳定性，以及策略网络/价值网络/概率比裁剪三大核心组件。C 错：裁剪阈值 " + tex("\\varepsilon") + " 并非越大越好，过大会失去限幅保护，引发策略性能突降。"
    },
    "ml_L6_139": {
      answer: false,
      pptRef: "第6讲 KP6-3《策略梯度与PPO》P9",
      explanationHtml: "错误。二者角色恰好说反：在 Actor-Critic 架构中，<strong>Actor（策略网络）</strong>负责输出动作或动作分布并与环境交互，<strong>Critic（价值网络）</strong>负责估计状态价值或动作价值以评估动作、构造优势信号。"
    },

    // ==================== KP6-4: 不确定性量化基础 ====================
    "ml_L6_140": {
      answer: "C",
      pptRef: "第6讲 KP6-4《不确定性量化基础》P4–P8",
      explanationHtml: "根据全方差分解 " + tex("\\operatorname{Var}(y|x,\\mathcal{D}) = E_w[\\sigma_w(x)^2] + \\operatorname{Var}_w[\\mu_w(x)]") + "，前项 " + tex("E_w[\\sigma_w(x)^2]") + " 反映数据生成噪声带来的<strong>偶然不确定性</strong>（收集更多同分布数据也无法彻底消除）；后项 " + tex("\\operatorname{Var}_w[\\mu_w(x)]") + " 反映权重后验分歧即<strong>认知不确定性</strong>。"
    },
    "ml_L6_141": {
      answer: "B",
      pptRef: "第6讲 KP6-4《不确定性量化基础》P7",
      explanationHtml: "认知不确定性源自训练数据覆盖不足与参数不确定，只有针对稀缺工况补充有效观测数据与标注才能降低（主动学习思想）。A 降的是测量偶然噪声，D 反而会放宽噪声方差。"
    },
    "ml_L6_142": {
      answer: "B",
      pptRef: "第6讲 KP6-4《不确定性量化基础》P5",
      explanationHtml: "传感器测量精度限制与随机测量噪声属于客观数据生成过程中的固有随机性（偶然不确定性）；未覆盖极端工况、训练轮次不足和权重初始化差异导致的模型分歧均属认知/建模方面的不确定性。"
    },
    "ml_L6_143": {
      answer: "B",
      pptRef: "第6讲 KP6-4《不确定性量化基础》P11–P12",
      explanationHtml: "深度神经网络参数维度极高、贝叶斯归一化常数积分不可解，变分推断用参数化的简单变分分布（如均值场高斯）去近似真实权重后验 " + tex("p(w|\\mathcal{D})") + "，将积分难题转化为最大化 ELBO 的优化问题。"
    },
    "ml_L6_144": {
      answer: false,
      pptRef: "第6讲 KP6-4《不确定性量化基础》P4–P5",
      explanationHtml: "错误。题目混淆了两类不确定性：由模型参数与数据覆盖不足引起的、可通过增加数据降低的是<strong>认知不确定性</strong>；偶然不确定性源于观测噪声和内在随机性，无法通过无限增加数据降为 0。"
    },

    // ==================== KP6-5: 实用 UQ ====================
    "ml_L6_145": {
      answer: "D",
      pptRef: "第6讲 KP6-5《实用UQ》P16",
      explanationHtml: "交付验证预测区间质量的四项核心验收指标为：经验覆盖率（PICP）、区间宽度/尖锐度（MPIW）、负对数似然（NLL）及校准曲线/校准性；训练阶段的 GPU 显存峰值属于研发训练资源预算，并非交付前预测区间验证指标。"
    },
    "ml_L6_146": {
      answer: "C",
      pptRef: "第6讲 KP6-5《实用UQ》P10, P15",
      explanationHtml: "深度集成需存储与前向 " + tex("M") + " 个模型，MC Dropout 需推理时 " + tex("T") + " 次随机前向，高斯过程受限于大规模数据核矩阵；唯有<strong>分位数回归</strong>可在单个网络上优化 Pinball 损失，推理时仅需<strong>1 次前向传播</strong>即可输出区间。"
    },
    "ml_L6_147": {
      answer: "B",
      pptRef: "第6讲 KP6-5《实用UQ》P4–P6, P15",
      explanationHtml: "MC Dropout 在推理阶段保持 Dropout 开启，并对同一输入执行 " + tex("T") + " 次（经验常取几十到一百次）随机前向传播，据此汇总均值、方差与分位数区间。"
    },
    "ml_L6_148": {
      answer: "B",
      pptRef: "第6讲 KP6-5《实用UQ》P16",
      explanationHtml: "横轴预测置信度为 0.90 而纵轴实际观测覆盖/准确率为 0.75（落在对角线下方，曲线下弯），说明模型标称信心高于实际达成水平，即<strong>过度自信（Overconfident）</strong>，生成的预测区间偏窄、覆盖不足。"
    },
    "ml_L6_149": {
      answer: true,
      pptRef: "第6讲 KP6-5《实用UQ》P12, P15",
      explanationHtml: "正确。分位数回归以单网络多分支在单次前向中同时输出上下分位边界（需配合保序避免分位数交叉），推理成本显著低于需运行 " + tex("T") + " 次采样的 MC Dropout，在严格实时控制中具有工程延迟优势。"
    },

    // ==================== KP6-6: 物理信息神经网络 PINN ====================
    "ml_L6_150": {
      answer: "B",
      pptRef: "第6讲 KP6-6《物理信息神经网络PINN》P1, P4–P5",
      explanationHtml: "在 PINN 总损失 " + tex("L=L_{\\text{数据}}+\\lambda_{\\text{物理}}L_{\\text{物理}}+\\lambda_{\\text{边界}}L_{\\text{边界}}") + " 中，将神经网络输出代入移项归零后的微分方程得到偏差项，称为<strong>物理残差项</strong>。"
    },
    "ml_L6_151": {
      answer: "B",
      pptRef: "第6讲 KP6-6《物理信息神经网络PINN》P12–P13",
      explanationHtml: "复杂 PDE 或含未知反演参数的方程适合以物理残差作软约束；而初始时刻健康指数为 100% 这类显式简单初始条件（及非负/有界），非常适合通过构造输出结构（如 " + tex("\\hat{u}(t)=u_0+t\\cdot N_\\theta(t)") + "）作为<strong>硬约束</strong>严格恒成立。"
    },
    "ml_L6_152": {
      answer: "B",
      pptRef: "第6讲 KP6-6《物理信息神经网络PINN》P1, P15–P16",
      explanationHtml: "除正问题求解状态外，PINN 另一大核心应用是<strong>反问题</strong>——将退化系数等未知物理参数设为可训练变量，与网络权重在稀疏观测下联合优化实现参数反演。"
    },
    "ml_L6_153": {
      answer: "B",
      pptRef: "第6讲 KP6-6《物理信息神经网络PINN》P5",
      explanationHtml: "按 PPT 物理残差三步法“移项归零 → 代入网络 → 读残差”，由 " + tex("\\frac{du}{dt}=-ku") + " 移项归零即得残差表达式 " + tex("\\frac{du}{dt}+ku") + "。"
    },
    "ml_L6_154": {
      answer: "B",
      pptRef: "第6讲 KP6-6《物理信息神经网络PINN》P5–P6",
      explanationHtml: "物理残差的核心是通过计算图<strong>自动微分</strong>求取网络输出对时间输入 " + tex("t") + " 的精确导数 " + tex("\\frac{\\mathrm{d}u}{\\mathrm{d}t}") + "，并计算其与方程右端 " + tex("-ku") + " 的差值（即 " + tex("\\frac{\\mathrm{d}u}{\\mathrm{d}t}+ku") + "）。"
    },

    // ==================== KP8-1: 注意力机制 ====================
    "ml_L8_113": {
      answer: "B",
      pptRef: "第8讲 KP8-1《注意力机制》P13–P14",
      explanationHtml: "无位置编码时，自注意力对输入序列的排列具有置换等变性，交换输入时刻顺序只会同步交换对应输出顺序，模型无法分辨事件发生的先后次序（如退化恶化 vs 好转）。"
    },
    "ml_L8_114": {
      answer: "A",
      pptRef: "第8讲 KP8-1《注意力机制》P14",
      explanationHtml: "缺少位置编码的自注意力呈现“排列等变”特性，无法区分序列顺序（注意力可处理变长序列、复杂度为 " + tex("O(n^2)") + " 平方级而非指数级、且天然支持并行）。"
    },
    "ml_L8_115": {
      answer: "B",
      pptRef: "第8讲 KP8-1《注意力机制》P9",
      explanationHtml: "PPT 8-1 P9 明确指出：无掩码自注意力等价于<strong>完全图</strong>上的注意力聚合——序列中每个时刻作为节点，任意两个位置之间均建立动态加权连接。"
    },
    "ml_L8_116": {
      answer: false,
      pptRef: "第8讲 KP8-1《注意力机制》P9",
      explanationHtml: "错误。在<strong>无掩码</strong>自注意力中，查询、键、值来自同一序列，每个位置可以聚合序列中<strong>全部可见位置（包括当前位置自身及未来位置）</strong>的信息；仅当施加因果掩码（如解码器）时才屏蔽未来位置。"
    },
    "ml_L8_117": {
      answer: true,
      pptRef: "第8讲 KP8-1《注意力机制》P6",
      explanationHtml: "正确。在各维近似独立、方差相近时，点积方差随键维度 " + tex("d_k") + " 线性增大，易致 softmax 饱和与梯度消失；除以 " + tex("\\sqrt{d_k}") + " 可将点积方差控制回常数量级，稳定训练。"
    },

    // ==================== KP8-2: Transformer 架构 ====================
    "ml_L8_118": {
      answer: "A",
      pptRef: "第8讲 KP8-2《Transformer架构》P12, P17",
      explanationHtml: "每行分块数为 " + tex("224 / 16 = 14") + "，每列分块数也为 " + tex("14") + "，网格总计 patch 序列长度为 " + tex("14 \\times 14 = 196") + "（不含额外 CLS token）。"
    },
    "ml_L8_119": {
      answer: "B",
      pptRef: "第8讲 KP8-2《Transformer架构》P3, P8–P10",
      explanationHtml: "编码器采用全序列双向自注意力（无因果掩码），且不含交叉注意力；解码器第一层为带因果掩码的自注意力（防止未来信息泄漏），随后才通过交叉注意力检索编码器输出。A、C、D 均与事实不符。"
    },
    "ml_L8_120": {
      answer: ["A", "B", "C"],
      pptRef: "第8讲 KP8-2《Transformer架构》P15",
      explanationHtml: "标准全局自注意力需计算序列任意两位置交互矩阵，带来 " + tex("O(n^2)") + " 时间与显存开销，在长周期设备监测场景遭遇显存与延迟瓶颈（A、B、C 正确）。层归一化仅按单位置特征维度操作，呈线性复杂度，并非瓶颈（D 错）。"
    },
    "ml_L8_121": {
      answer: ["A", "B", "D"],
      pptRef: "第8讲 KP8-2《Transformer架构》P2, P4, P6",
      explanationHtml: "层归一化对齐单位置特征向量分布、抑制层间数值尺度漂移，配合残差连接缓解梯度消失/爆炸、加速收敛并提升对噪声扰动的鲁棒性（A、B、D 正确）。LayerNorm 不改变自注意力 " + tex("O(n^2)") + " 复杂度（C 错）。"
    },
    "ml_L8_122": {
      answer: true,
      pptRef: "第8讲 KP8-2《Transformer架构》P12",
      explanationHtml: "正确。ViT 将二维图像划分为固定大小 patch 并线性投影为 token 序列（辅以 2D 位置编码），使图像得以直接复用序列型 Transformer 编码器架构。"
    },

    // ==================== KP8-3: 自监督预训练与微调 ====================
    "ml_L8_123": {
      answer: "C",
      pptRef: "第8讲 KP8-3《自监督预训练与微调》P3, P14",
      explanationHtml: "PPT 列出的三类自监督任务为：① 掩码重构（A）、② 自回归下一词元/时间步预测（B）、③ 对比学习（D）；使用人工标注标签训练端到端分类器属于<strong>有监督学习</strong>。"
    },
    "ml_L8_124": {
      answer: "D",
      pptRef: "第8讲 KP8-3《自监督预训练与微调》P1, P3",
      explanationHtml: "掩码建模通常仅对被遮挡的约 15% 部分计算重构损失，与普通自编码器重构完整输入有所区别（D 正确）。A/B 颠倒了自监督与伪标签定义（自监督由数据自身构造，伪标签才由已有模型预测产生）；C 错，下游测试评估仍不可缺失。"
    },
    "ml_L8_125": {
      answer: "B",
      pptRef: "第8讲 KP8-3《自监督预训练与微调》P8–P10",
      explanationHtml: "生成长文本故障诊断报告属于自回归文本生成任务，GPT 类解码器模型的下一词元自回归预训练目标与逐词生成推理天然一致（B 正确）。D 错在因果掩码屏蔽未来而非“参考未来”；BERT 掩码目标更偏表示理解与分类抽取。"
    },
    "ml_L8_126": {
      answer: ["A", "C"],
      pptRef: "第8讲 KP8-3《自监督预训练与微调》P4, P12–P13",
      explanationHtml: "微调以预训练权重为初始点在少量带标签下游数据更新（A 对），源域与目标域越相近正向迁移收益越显著（C 对）。微调通常需使用<strong>更小</strong>学习率防破坏预训练知识（B 错），且必须设独立验证集防过拟合（D 错）。"
    },
    "ml_L8_127": {
      answer: ["A", "B", "C", "D"],
      pptRef: "第8讲 KP8-3《自监督预训练与微调》P12",
      explanationHtml: "PPT 8-3 P12 给出了随标注量递增的四档微调阶梯：线性探测→调任务头→逐层解冻→全量微调配合正则早停，并恪守“验证集选超参、测试集仅用于最终一次评价”的无泄漏原则，四项全对。"
    },

    // ==================== KP8-5: 使用范式与展望 ====================
    "ml_L8_131": {
      answer: ["A", "B", "D"],
      pptRef: "第8讲 KP8-5《使用范式与展望》P3, P6, P8",
      explanationHtml: "提示设计的六项要素强调清晰角色、约束（标准编号）、明确输出格式及分步列出证据再下结论（A、B、D 正确）。模糊任务要求是诱发大模型“幻觉”的主要来源之一（C 错）。"
    },
    "ml_L8_132": {
      answer: false,
      pptRef: "第8讲 KP8-5《使用范式与展望》P4–P5",
      explanationHtml: "错误。上下文学习（ICL）在参数<strong>完全冻结</strong>状态下，仅通过在单次前向推理的提示中放入若干任务示例即可即时完成任务适配，不更新模型权重。"
    },
    "ml_L8_133": {
      answer: false,
      pptRef: "第8讲 KP8-5《使用范式与展望》P9–P11, P14",
      explanationHtml: "错误。RAG 能够提供外部证据并显著缓解参数知识过期/缺失引起的幻觉，但受限于检索质量、知识库准确度与模型忠实度，<strong>无法从根本上彻底消除</strong>幻觉，仍需来源标注与人工复核验证。"
    },
    "ml_L8_134": {
      answer: false,
      pptRef: "第8讲 KP8-5《使用范式与展望》P2, P4–P5",
      explanationHtml: "错误。上下文学习（ICL）属于非参数更新的提示适配路径，无需对模型权重进行微调；仅当需要改变模型参数记忆时才选择 LoRA 等微调路线。"
    },
    "ml_L8_135": {
      answer: false,
      pptRef: "第8讲 KP8-5《使用范式与展望》P1",
      explanationHtml: "错误。时序基础模型在大规模通用时序上预训练后，可通过零样本或少量样本微调/提示迁移适配特定行业设备的监测任务，不必总是从零重新训练（实际收益需在验证集与基线对比确认）。"
    },

    // ==================== KP8-6: 课程总结 ====================
    "ml_L8_136": {
      answer: "C",
      pptRef: "第8讲 KP8-6《课程总结》P14–P17 课程项目与综述规范",
      explanationHtml: "高质量研究提案综述应按问题演进与方法适配脉络分类梳理并明确现有研究缺口（A、B、D 均属规范写法）；简单堆砌文献清单而不做分类评述与缺口提炼是典型的综述错误（C）。"
    },
    "ml_L8_137": {
      answer: "C",
      pptRef: "第8讲 KP8-6《课程总结》P14–P17 课程项目与综述规范",
      explanationHtml: "综述应按照技术演进路径客观梳理国内外既有成果，并精准定位当前痛点与研究缺口（C 正确）；堆砌罗列、刻意贬低前人工作、无关引文凑字均属错误做法。"
    },
    "ml_L8_138": {
      answer: "B",
      pptRef: "第8讲 KP8-6《课程总结》P2, P7, P17",
      explanationHtml: "可靠性工业场景有别于通用大数据视觉/NLP 的最核心难点在于<strong>小样本、类别极端不平衡、真实失效样本稀缺</strong>及防泄漏/可解释性等工程约束（并非只看准确率或必须用大模型）。"
    },
    "ml_L8_139": {
      answer: ["A", "B", "C"],
      pptRef: "第8讲 KP8-6《课程总结》P14–P17 课程项目与综述规范",
      explanationHtml: "A（逻辑缺失简单堆砌）、B（刻意回避直接相关研究）、C（不足分析空泛不聚焦）都是研究提案综述中必须避免的常见通病；D 按技术路径分类梳理并明确缺口是正确规范。"
    },
    "ml_L8_140": {
      answer: false,
      pptRef: "第8讲 KP8-6《课程总结》P12",
      explanationHtml: "错误。PPT 8-6 P12 明确警示“空白 ≠ 候选方向”：识别出的交叉空白必须通过三项检验（①有真实工程需求吗？②所需数据够得着吗？③空白是因为未研究，还是因技术不可行/缺少应用价值？），只有三者俱备才具备选题价值。"
    }
  };
})();
