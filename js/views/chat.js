// AI 问答页 - 3 步对话
const ChatView = {
  template: `
    <div class="chat-view">
      <div class="progress-bar">
        <div class="progress-step" :class="{active: step>=1, done: step>1}">
          <span class="step-num">1</span>
          <span class="step-label">时间+地点</span>
        </div>
        <div class="progress-line" :class="{done: step>1}"></div>
        <div class="progress-step" :class="{active: step>=2, done: step>2}">
          <span class="step-num">2</span>
          <span class="step-label">人员</span>
        </div>
        <div class="progress-line" :class="{done: step>2}"></div>
        <div class="progress-step" :class="{active: step>=3}">
          <span class="step-num">3</span>
          <span class="step-label">预算+偏好</span>
        </div>
      </div>

      <div class="chat-container">
        <!-- Step 1: 时间+地点 -->
        <div v-if="step === 1" class="chat-bubble">
          <div class="bubble-header">
            <span class="ai-avatar">🤖</span>
            <span class="ai-label">AI 助手</span>
            <span class="bubble-time">11:23</span>
          </div>
          <div class="bubble-content">
            <p v-if="aiUnderstood">
              我理解你想去 <strong>{{ aiUnderstood.destinations.map(d=>d.name).join('、') }}</strong>，
              {{ aiUnderstood.startDate }} → {{ aiUnderstood.endDate }}，共 {{ aiUnderstood.duration }} 天。
              请确认时间地点：
            </p>
            <p v-else>请补充你的旅行信息：</p>

            <div v-if="aiUnderstood && aiUnderstood.seasonHint" class="season-hint">
              {{ aiUnderstood.seasonHint }}
            </div>

            <div class="form-grid">
              <div class="form-item">
                <label>出发地</label>
                <select v-model="form.fromCity">
                  <option value="">请选择</option>
                  <option v-for="(city, key) in citiesList" :key="key" :value="key">{{ city.name }}</option>
                </select>
              </div>
              <div class="form-item">
                <label>出行日期</label>
                <input type="date" v-model="form.startDate">
              </div>
              <div class="form-item">
                <label>回程日期</label>
                <input type="date" v-model="form.endDate">
              </div>
              <div class="form-item full">
                <label>目的地（可多选）</label>
                <div class="city-chips">
                  <label v-for="(city, key) in citiesList" :key="key" class="city-chip" :class="{active: form.destinations.includes(key)}">
                    <input type="checkbox" :value="key" v-model="form.destinations" style="display:none">
                    {{ city.name }}
                  </label>
                </div>
              </div>
            </div>

            <details class="expand-block">
              <summary>✏️ 补充或修改</summary>
              <textarea v-model="form.note1" rows="2" placeholder="例：希望中转香港，5月前樱花季"></textarea>
            </details>
          </div>
        </div>

        <!-- Step 2: 人员 -->
        <div v-if="step === 2" class="chat-bubble">
          <div class="bubble-header">
            <span class="ai-avatar">🤖</span>
            <span class="ai-label">AI 助手</span>
            <span class="bubble-time">11:24</span>
          </div>
          <div class="bubble-content">
            <p>请问你们一共几位？年龄结构如何？</p>

            <div class="people-form">
              <div class="people-group-block">
                <h4>成人（18-59岁）</h4>
                <input type="number" v-model.number="form.adults" min="0">
              </div>
              <div class="people-group-block">
                <h4>老人</h4>
                <div class="age-row">
                  <label>60-69岁</label>
                  <input type="number" v-model.number="form.elder1" min="0">
                </div>
                <div class="age-row">
                  <label>70-79岁</label>
                  <input type="number" v-model.number="form.elder2" min="0">
                </div>
                <div class="age-row">
                  <label>80岁以上</label>
                  <input type="number" v-model.number="form.elder3" min="0">
                </div>
              </div>
              <div class="people-group-block">
                <h4>儿童</h4>
                <div class="age-row">
                  <label>0-3岁</label>
                  <input type="number" v-model.number="form.child1" min="0">
                </div>
                <div class="age-row">
                  <label>4-6岁</label>
                  <input type="number" v-model.number="form.child2" min="0">
                </div>
                <div class="age-row">
                  <label>7-12岁</label>
                  <input type="number" v-model.number="form.child3" min="0">
                </div>
              </div>
              <div class="people-group-block">
                <h4>你们的关系</h4>
                <div class="relation-chips">
                  <label v-for="r in relations" :key="r" class="relation-chip" :class="{active: form.relation === r}">
                    <input type="radio" :value="r" v-model="form.relation" style="display:none">
                    {{ r }}
                  </label>
                </div>
              </div>
            </div>

            <details class="expand-block">
              <summary>✏️ 补充或修改</summary>
              <textarea v-model="form.note2" rows="2" placeholder="例：老人腿脚不便，小孩5岁爱跑"></textarea>
            </details>
          </div>
        </div>

        <!-- Step 3: 预算+偏好 -->
        <div v-if="step === 3" class="chat-bubble">
          <div class="bubble-header">
            <span class="ai-avatar">🤖</span>
            <span class="ai-label">AI 助手</span>
            <span class="bubble-time">11:25</span>
          </div>
          <div class="bubble-content">
            <p>最后确认预算和偏好：</p>

            <div class="budget-options">
              <label v-for="b in budgetOptions" :key="b.value" class="budget-card" :class="{active: form.budget === b.value}">
                <input type="radio" :value="b.value" v-model="form.budget" style="display:none">
                <div class="budget-name">{{ b.name }}</div>
                <div class="budget-price">{{ b.price }}</div>
              </label>
            </div>

            <div class="preference-section">
              <h4>饮食禁忌（多选）</h4>
              <div class="pref-tags">
                <label v-for="p in dietOptions" :key="p" class="pref-tag" :class="{active: form.diets.includes(p)}">
                  <input type="checkbox" :value="p" v-model="form.diets" style="display:none">
                  {{ p }}
                </label>
              </div>
            </div>

            <div class="preference-section">
              <h4>节奏偏好</h4>
              <div class="pref-tags">
                <label v-for="p in paceOptions" :key="p" class="pref-tag" :class="{active: form.pace === p}">
                  <input type="radio" :value="p" v-model="form.pace" style="display:none">
                  {{ p }}
                </label>
              </div>
            </div>

            <details class="expand-block">
              <summary>✏️ 补充或修改</summary>
              <textarea v-model="form.note3" rows="2" placeholder="例：希望多一点亲子活动"></textarea>
            </details>

            <div class="summary-box">
              <h4>📋 行程摘要</h4>
              <ul>
                <li>出发：{{ getCityName(form.fromCity) }}</li>
                <li>目的地：{{ form.destinations.map(getCityName).join('、') }}</li>
                <li>日期：{{ form.startDate }} → {{ form.endDate }}</li>
                <li>人员：{{ getTotalPeople() }} 人（成人{{ form.adults }} / 老人{{ getTotalElder() }} / 儿童{{ getTotalChild() }}）</li>
                <li>预算：{{ getBudgetName() }}</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      <div class="chat-actions">
        <button class="btn-secondary" :disabled="step === 1" @click="prevStep">← 上一步</button>
        <button class="btn-primary" :disabled="!canProceed" @click="nextStep">
          {{ step === 3 ? '开始生成 ✨' : '下一步 →' }}
        </button>
      </div>
    </div>
  `,
  props: {
    initialInput: String,
    aiUnderstood: Object
  },
  data() {
    return {
      step: 1,
      form: {
        fromCity: '',
        startDate: '',
        endDate: '',
        destinations: [],
        adults: 2,
        elder1: 0,
        elder2: 0,
        elder3: 0,
        child1: 0,
        child2: 0,
        child3: 0,
        relation: '',
        budget: 'standard',
        diets: [],
        pace: '适中',
        note1: '',
        note2: '',
        note3: ''
      },
      relations: ['一家三代', '夫妻二人', '情侣', '朋友/闺蜜', '同事团建'],
      budgetOptions: [
        { value: 'economy', name: '经济', price: '¥300-500/人/天' },
        { value: 'standard', name: '标准', price: '¥600-1000/人/天' },
        { value: 'comfort', name: '舒适', price: '¥1200-2000/人/天' },
        { value: 'luxury', name: '豪华', price: '¥2500+/人/天' }
      ],
      dietOptions: ['忌辣', '忌海鲜', '素食', '清真', '儿童口味', '老人软烂'],
      paceOptions: ['紧凑', '适中', '宽松']
    };
  },
  computed: {
    citiesList() {
      return CITIES_DATA;
    },
    canProceed() {
      if (this.step === 1) {
        return this.form.fromCity && this.form.startDate && this.form.endDate && this.form.destinations.length > 0;
      }
      if (this.step === 2) {
        return this.getTotalPeople() > 0;
      }
      return true;
    }
  },
  mounted() {
    // 从 AI 提取结果填充
    if (this.aiUnderstood) {
      this.form.fromCity = this.aiUnderstood.fromCity || '';
      this.form.startDate = this.aiUnderstood.startDate || '';
      this.form.endDate = this.aiUnderstood.endDate || '';
      this.form.destinations = this.aiUnderstood.destinations.map(d => d.key);
    }
  },
  methods: {
    getCityName(key) {
      return CITIES_DATA[key] ? CITIES_DATA[key].name : key;
    },
    getTotalPeople() {
      return (this.form.adults || 0) + this.getTotalElder() + this.getTotalChild();
    },
    getTotalElder() {
      return (this.form.elder1 || 0) + (this.form.elder2 || 0) + (this.form.elder3 || 0);
    },
    getTotalChild() {
      return (this.form.child1 || 0) + (this.form.child2 || 0) + (this.form.child3 || 0);
    },
    getBudgetName() {
      const b = this.budgetOptions.find(x => x.value === this.form.budget);
      return b ? b.name : '标准';
    },
    prevStep() {
      if (this.step > 1) this.step--;
    },
    nextStep() {
      if (this.step < 3) {
        this.step++;
      } else {
        this.$emit('confirm', this.form);
      }
    }
  }
};