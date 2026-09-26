// 生成中 Loading 视图
const LoadingView = {
  template: `
    <div class="loading-view">
      <h2>✨ AI 正在规划你的旅程</h2>
      <div class="loading-spinner">◉◉◉</div>

      <div class="loading-progress">
        <div class="progress-track">
          <div class="progress-fill" :style="{width: progress + '%'}"></div>
        </div>
        <div class="progress-percent">{{ progress }}%</div>
      </div>

      <div class="loading-steps">
        <div class="loading-step" :class="{done: progress >= 15}">
          <span class="step-icon">{{ progress >= 15 ? '✅' : '◉' }}</span>
          分析你的需求
        </div>
        <div class="loading-step" :class="{done: progress >= 30}">
          <span class="step-icon">{{ progress >= 30 ? '✅' : progress >= 15 ? '◉' : '○' }}</span>
          查询{{ destinationNames }}天气
        </div>
        <div class="loading-step" :class="{done: progress >= 50}">
          <span class="step-icon">{{ progress >= 50 ? '✅' : progress >= 30 ? '◉' : '○' }}</span>
          筛选适合景点
        </div>
        <div class="loading-step" :class="{done: progress >= 70}">
          <span class="step-icon">{{ progress >= 70 ? '✅' : progress >= 50 ? '◉' : '○' }}</span>
          推荐餐饮安排
        </div>
        <div class="loading-step" :class="{done: progress >= 85}">
          <span class="step-icon">{{ progress >= 85 ? '✅' : progress >= 70 ? '◉' : '○' }}</span>
          估算预算分布
        </div>
        <div class="loading-step" :class="{done: progress >= 100}">
          <span class="step-icon">{{ progress >= 100 ? '✅' : progress >= 85 ? '◉' : '○' }}</span>
          生成行李清单
        </div>
      </div>

      <div class="loading-tip">通常需要 15-30 秒</div>
    </div>
  `,
  props: {
    destinations: Array
  },
  data() {
    return {
      progress: 0
    };
  },
  computed: {
    destinationNames() {
      return this.destinations.map(d => d.name).join('、');
    }
  },
  mounted() {
    this.interval = setInterval(() => {
      if (this.progress < 100) {
        this.progress += Math.random() * 8 + 2;
        if (this.progress > 100) this.progress = 100;
      }
    }, 300);
  },
  beforeUnmount() {
    clearInterval(this.interval);
  }
};