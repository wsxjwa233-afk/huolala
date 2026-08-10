<template>
  <view class="chat-page">
    <!-- 自定义导航栏 -->
    <custom-navbar :title="driverName || '与司机沟通'" show-back mode="solid">
      <template #right>
        <view v-if="driverPhone" class="nav-call" @tap="onCallDriver" hover-class="nav-call-hover">
          <image src="/static/icons/phone-blue.png" mode="aspectFit"></image>
        </view>
      </template>
    </custom-navbar>

    <!-- 聊天区域 -->
    <scroll-view
      scroll-y
      class="message-list"
      :scroll-into-view="scrollIntoView"
      scroll-with-animation
      :scroll-anchoring="true"
    >
      <!-- 会话提示卡 -->
      <view class="chat-tip">
        <view class="chat-tip-ico">
          <image src="/static/icons/headset.png" mode="aspectFit"></image>
        </view>
        <text>您与 {{ driverName }} 的对话将受到隐私保护</text>
      </view>

      <view v-if="loading" class="chat-loading">消息加载中...</view>

      <view
        v-for="item in messageList"
        :key="item.id"
        :id="`msg-${item.id}`"
        class="message-item"
        :class="item.type === 'user' ? 'user' : 'driver'"
      >
        <view v-if="item.type === 'driver'" class="message-avatar">
          {{ driverInitial }}
        </view>

        <view class="message-content">
          <view class="message-bubble">
            <text>{{ item.content }}</text>
          </view>
          <view class="message-time">{{ item.time }}</view>
        </view>

        <view v-if="item.type === 'user'" class="message-avatar user-avatar">我</view>
      </view>

      <view id="msg-bottom" class="safe-anchor"></view>
    </scroll-view>

    <!-- 底部输入区 -->
    <view class="input-bar">
      <view class="input-wrapper">
        <input
          class="message-input"
          :value="inputText"
          placeholder="输入消息..."
          placeholder-class="input-placeholder"
          adjust-position
          @input="onInput"
          @confirm="onSend"
        />
      </view>
      <view class="send-btn" :class="{ 'is-disabled': !inputText.trim() }" @tap="onSend">发送</view>
    </view>
  </view>
</template>

<script>
import toast from '../../utils/toast'
import { authCloudCall } from '../../utils/request'

export default {
  data() {
    return {
      driverName: '司机',
      orderId: '',
      orderNo: '',
      driverOpenid: '',
      driverPhone: '',
      messageList: [],
      inputText: '',
      loading: false,
      scrollIntoView: ''
    }
  },

  computed: {
    driverInitial() {
      return this.driverName ? this.driverName.charAt(0) : '司'
    }
  },

  onLoad(options) {
    const { orderId, orderNo, driverName, driverOpenid, driverPhone } = options || {}

    this.orderId = orderId || ''
    this.orderNo = orderNo || ''
    this.driverName = driverName ? decodeURIComponent(driverName) : '司机'
    this.driverOpenid = driverOpenid || ''
    this.driverPhone = driverPhone || ''

    // 加载聊天记录
    if (this.orderId) {
      this.loadChatHistory()
    } else {
      this.loadLocalChatHistory()
    }
  },

  onShow() {
    // 每次显示时刷新聊天记录
    if (this.orderId) {
      this.loadChatHistory()
    }
  },

  methods: {
    // 从云端加载聊天历史
    async loadChatHistory() {
      if (!this.orderId) return

      try {
        this.loading = true

        const result = await authCloudCall('message', {
          action: 'getChatHistory',
          data: { orderId: this.orderId }
        }, { showLoading: false, showError: false })

        if (result && result.list) {
          this.messageList = result.list.map((msg) => this.formatMessage(msg))
        } else {
          this.loadLocalChatHistory()
        }
      } catch (err) {
        console.error('加载聊天记录失败:', err)
        this.loadLocalChatHistory()
      } finally {
        this.loading = false
        this.scrollToBottom()
      }
    },

    // 加载本地聊天记录
    loadLocalChatHistory() {
      const key = `chat_${this.orderNo || 'local'}`
      let history = uni.getStorageSync(key) || []
      if (!Array.isArray(history)) history = []

      // 如果本地没有，添加一条欢迎消息
      if (history.length === 0) {
        history.push({
          id: 'welcome',
          type: 'driver',
          content: `您好，我是${this.driverName}，很高兴为您服务！`,
          time: this.formatTime(new Date())
        })
      }

      this.messageList = history
      this.loading = false
      this.scrollToBottom()
    },

    // 格式化消息
    formatMessage(msg) {
      const app = getApp()
      const createTime = msg.createTime ? new Date(msg.createTime) : new Date()

      return {
        id: msg._id || msg.id,
        type: msg.fromOpenid === app.globalData.openid ? 'user' : 'driver',
        content: msg.content,
        time: this.formatTime(createTime)
      }
    },

    // 格式化时间
    formatTime(date) {
      const now = new Date()
      const isToday = date.toDateString() === now.toDateString()

      if (isToday) {
        return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      } else {
        return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' }) + ' ' +
          date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })
      }
    },

    // 滚动到底部
    scrollToBottom() {
      this.scrollIntoView = ''
      this.$nextTick(() => {
        this.scrollIntoView = 'msg-bottom'
      })
    },

    // 保存聊天记录到本地
    saveChatHistory() {
      const key = `chat_${this.orderNo || 'local'}`
      uni.setStorageSync(key, this.messageList)
    },

    onInput(e) {
      this.inputText = e.detail.value
    },

    onSend() {
      const content = this.inputText.trim()
      if (!content) return

      const newMessage = {
        id: Date.now().toString(),
        type: 'user',
        content,
        time: this.formatTime(new Date())
      }

      this.messageList = [...this.messageList, newMessage]
      this.inputText = ''
      this.saveChatHistory()
      this.scrollToBottom()

      if (this.orderId && this.driverOpenid) {
        this.sendMessageToCloud(newMessage)
      }
    },

    // 发送消息到云端
    async sendMessageToCloud(message) {
      try {
        await authCloudCall('message', {
          action: 'sendChatMessage',
          data: {
            orderId: this.orderId,
            toOpenid: this.driverOpenid,
            content: message.content
          }
        }, { showLoading: false, showError: false })
      } catch (err) {
        console.error('发送消息失败:', err)
      }
    },

    // 拨打司机电话
    onCallDriver() {
      if (!this.driverPhone) return

      uni.makePhoneCall({
        phoneNumber: this.driverPhone,
        fail: () => {
          toast.error('拨打失败')
        }
      })
    }
  }
}
</script>

<style lang="scss" scoped>
.chat-page {
  height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--md-surface);
}

/* ========== 导航栏呼叫按钮 ========== */
.nav-call {
  width: 64rpx;
  height: 64rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: var(--md-primary-container);
  transition: transform var(--duration-1) var(--ease-standard);
}

.nav-call-hover {
  transform: scale(0.9);
}

.nav-call image {
  width: 36rpx;
  height: 36rpx;
}

/* ========== 消息列表 ========== */
.message-list {
  flex: 1;
  padding: 24rpx;
  box-sizing: border-box;
}

.chat-loading {
  text-align: center;
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
  padding: 8rpx 0 24rpx;
  opacity: 0.7;
}

/* 会话提示卡 */
.chat-tip {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12rpx;
  padding: 16rpx 24rpx;
  margin-bottom: 32rpx;
  background: var(--md-surface-container-low);
  border-radius: var(--radius-full);
}

.chat-tip-ico {
  width: 32rpx;
  height: 32rpx;
  opacity: 0.6;
}

.chat-tip-ico image {
  width: 100%;
  height: 100%;
}

.chat-tip text {
  font-size: 22rpx;
  color: var(--md-on-surface-variant);
}

/* 消息项 */
.message-item {
  display: flex;
  margin-bottom: 32rpx;
  align-items: flex-end;
  gap: 16rpx;
}

.message-item.user {
  flex-direction: row-reverse;
}

.message-avatar {
  width: 72rpx;
  height: 72rpx;
  border-radius: 50%;
  background: linear-gradient(135deg, #1A5ECB 0%, #3B82F6 100%);
  color: var(--md-on-primary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 28rpx;
  font-weight: 700;
  flex-shrink: 0;
  box-shadow: var(--shadow-2);
}

.user-avatar {
  background: var(--md-surface-container-high);
  color: var(--md-on-surface-variant);
  box-shadow: none;
}

.message-content {
  max-width: 70%;
  display: flex;
  flex-direction: column;
}

.message-item.user .message-content {
  align-items: flex-end;
}

/* 气泡（MD3 圆角设计：司机左 4 圆角，用户右 4 圆角） */
.message-bubble {
  padding: 22rpx 28rpx;
  border-radius: var(--radius-lg);
  background: var(--md-surface-container-lowest);
  box-shadow: var(--shadow-1);
  position: relative;
}

.message-item.driver .message-bubble {
  border-top-left-radius: var(--radius-xs);
  background: var(--md-surface-container-lowest);
}

.message-item.user .message-bubble {
  border-top-right-radius: var(--radius-xs);
  background: var(--md-primary);
}

.message-bubble text {
  font-size: 28rpx;
  line-height: 1.55;
  color: var(--md-on-surface);
  word-break: break-all;
}

.message-item.user .message-bubble text {
  color: var(--md-on-primary);
}

.message-time {
  font-size: 20rpx;
  color: var(--md-on-surface-variant);
  margin-top: 10rpx;
  opacity: 0.8;
}

.safe-anchor {
  height: 20rpx;
}

/* ========== 底部输入区 ========== */
.input-bar {
  background: var(--md-surface-container-lowest);
  padding: 20rpx 24rpx calc(20rpx + env(safe-area-inset-bottom, 0px));
  display: flex;
  align-items: center;
  gap: 20rpx;
  box-shadow: 0 -4rpx 24rpx rgba(25, 27, 32, 0.08);
  z-index: 30;
  flex-shrink: 0;
}

.input-wrapper {
  flex: 1;
  background: var(--md-surface-container-high);
  border-radius: var(--radius-full);
  padding: 0 32rpx;
  height: 88rpx;
  display: flex;
  align-items: center;
}

.input-wrapper.is-focus {
  border: 2rpx solid var(--md-primary);
  background: var(--md-surface-container-lowest);
}

.message-input {
  flex: 1;
  font-size: 29rpx;
  color: var(--md-on-surface);
}

.input-placeholder {
  color: var(--md-on-surface-variant);
  opacity: 0.6;
}

.send-btn {
  flex-shrink: 0;
  height: 88rpx;
  padding: 0 44rpx;
  border-radius: var(--radius-full);
  background: var(--md-primary);
  color: var(--md-on-primary);
  font-size: 28rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: var(--shadow-2);
  transition: all var(--duration-2) var(--ease-emphasized);
}

.send-btn:active {
  transform: scale(0.94);
  filter: brightness(0.9);
}

.send-btn.is-disabled {
  background: var(--md-surface-container-high);
  color: var(--md-on-surface-variant);
  box-shadow: none;
  opacity: 0.8;
}
</style>
