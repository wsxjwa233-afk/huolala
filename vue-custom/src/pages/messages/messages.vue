<template>
  <view class="messages-page">
    <!-- Tab 切换（MD3 Segmented） -->
    <view class="tabs-wrap">
      <view class="tabs">
        <view
          v-for="tab in tabs"
          :key="tab.key"
          class="tab-item"
          :class="{ active: currentTab === tab.key }"
          :data-key="tab.key"
          @tap="onTabChange"
        >
          {{ tab.text }}
        </view>
      </view>
    </view>

    <!-- 消息列表 -->
    <scroll-view
      scroll-y
      class="msg-list"
      style="height: calc(100vh - 128rpx);"
      :scroll-top="scrollTop"
      @scroll="onScroll"
    >
      <!-- 未读提示 -->
      <view v-if="unreadCount > 0" class="unread-bar">
        您有 {{ unreadCount }} 条未读消息
      </view>

      <!-- 空状态 -->
      <view v-if="messageList.length === 0" class="md-empty">
        <view class="md-empty-icon">
          <image src="/static/icons/message.png" mode="aspectFit"></image>
        </view>
        <view class="md-empty-title">暂无消息</view>
        <view class="md-empty-desc">消息通知将在这里显示</view>
      </view>

      <!-- 消息项 -->
      <view
        v-for="item in messageList"
        :key="item.id"
        class="msg-item"
        hover-class="msg-hover"
        :data-msg="item"
        @tap="onMessageTap"
      >
        <view class="msg-avatar" :class="'avatar-' + item.type">{{ item.avatarText }}</view>
        <view class="msg-body">
          <view class="msg-name">{{ item.name }}</view>
          <view class="msg-preview">{{ item.preview }}</view>
        </view>
        <view class="msg-meta">
          <view class="msg-time">{{ item.time }}</view>
          <view v-if="item.unread" class="msg-badge-dot"></view>
        </view>
      </view>

      <!-- 安全区占位 -->
      <view class="safe-bottom"></view>
    </scroll-view>
  </view>
</template>

<script>
import { authCloudCall } from '../../utils/request'

const PAGE_STATE_KEY = 'messages_page_state'

export default {
  data() {
    return {
      tabs: [
        { key: 'all', text: '全部' },
        { key: 'order', text: '订单消息' },
        { key: 'system', text: '系统通知' }
      ],
      currentTab: 'all',
      messageList: [],
      unreadCount: 0,
      loading: false,
      refreshing: false,
      scrollTop: 0
    }
  },

  onLoad() {
    if (!getApp().globalData.isLoggedIn) {
      uni.redirectTo({ url: '/pages/login/login' })
      return
    }
  },

  onShow() {
    this.restoreState()
    this.loadMessages()
  },

  onHide() {
    this.saveState()
  },

  onPullDownRefresh() {
    this.loadMessages(true)
  },

  methods: {
    // 恢复状态
    restoreState() {
      const state = uni.getStorageSync(PAGE_STATE_KEY)
      if (state) {
        this.currentTab = state.currentTab || 'all'
        this.scrollTop = state.scrollTop || 0
      }
    },

    // 保存状态
    saveState() {
      uni.setStorageSync(PAGE_STATE_KEY, {
        currentTab: this.currentTab,
        scrollTop: this.scrollTop
      })
    },

    // 滚动事件（节流保存滚动位置）
    onScroll(e) {
      const scrollTop = e.detail.scrollTop
      this._scrollTimer && clearTimeout(this._scrollTimer)
      this._scrollTimer = setTimeout(() => {
        uni.setStorageSync(PAGE_STATE_KEY, {
          currentTab: this.currentTab,
          scrollTop
        })
      }, 300)
    },

    // Tab 切换
    onTabChange(e) {
      const key = e.currentTarget.dataset.key
      this.currentTab = key
      this.scrollTop = 0
      this.loadMessages()
    },

    // 加载消息列表
    async loadMessages(refresh = false) {
      if (this.loading) return

      this.loading = true
      this.refreshing = refresh

      try {
        const { currentTab } = this

        // 转换类型筛选
        let type = null
        if (currentTab === 'order') {
          type = 'order'
        } else if (currentTab === 'system') {
          type = 'sys'
        }

        const result = await authCloudCall('message', {
          action: 'getMessageList',
          type
        }, { showLoading: false, showError: false })

        if (result && result.list) {
          // 格式化消息数据
          this.messageList = result.list.map(msg => this.formatMessage(msg))
          this.unreadCount = result.unreadCount || 0
        } else {
          this.messageList = []
        }
      } catch (err) {
        console.error('加载消息失败:', err)
        this.messageList = []
      }

      this.loading = false
      this.refreshing = false
      uni.stopPullDownRefresh()
    },

    // 格式化消息数据
    formatMessage(msg) {
      // 转换时间格式
      let timeText = ''
      const createTime = msg.createTime ? new Date(msg.createTime) : new Date()
      const now = new Date()
      const diffMs = now - createTime
      const diffMin = Math.floor(diffMs / 60000)

      if (diffMin < 1) {
        timeText = '刚刚'
      } else if (diffMin < 60) {
        timeText = `${diffMin}分钟前`
      } else if (diffMin < 1440) {
        timeText = `${Math.floor(diffMin / 60)}小时前`
      } else if (diffMin < 10080) {
        timeText = `${Math.floor(diffMin / 1440)}天前`
      } else {
        timeText = `${createTime.getMonth() + 1}/${createTime.getDate()}`
      }

      // 获取名字首字
      let avatarText = '系'
      let name = '系统通知'
      if (msg.type === 'driver' || msg.type === 'order') {
        name = msg.driverInfo?.name || '司机'
        avatarText = name.charAt(0)
      } else if (msg.title) {
        name = msg.title
        avatarText = name.charAt(0)
      }

      return {
        id: msg._id,
        type: msg.type,
        avatarText,
        name,
        preview: msg.content || msg.title || '',
        time: timeText,
        unread: !msg.isRead,
        orderNo: msg.orderNo || '',
        orderId: msg.relatedId || '',
        link: msg.link || ''
      }
    },

    // 点击消息
    onMessageTap(e) {
      const msg = e.currentTarget.dataset.msg

      // 标记消息为已读
      if (msg.unread) {
        this.markAsRead(msg.id)
      }

      if (msg.type === 'driver' || msg.type === 'order') {
        // 优先跳转订单跟踪/详情链接（消息推送时已生成），否则进入聊天
        if (msg.link) {
          uni.navigateTo({ url: msg.link })
        } else if (msg.orderId) {
          uni.navigateTo({
            url: `/pages/chat/chat?orderId=${msg.orderId}&driverName=${encodeURIComponent(msg.name)}`
          })
        }
      } else {
        // 系统消息显示详情
        uni.showModal({
          title: msg.name,
          content: msg.preview,
          showCancel: false,
          confirmText: '我知道了'
        })
      }
    },

    // 标记已读
    async markAsRead(messageId) {
      try {
        await authCloudCall('message', {
          action: 'markAsRead',
          messageId
        }, { showLoading: false, showError: false })

        // 更新本地状态
        this.messageList = this.messageList.map(m => {
          if (m.id === messageId) {
            return { ...m, unread: false }
          }
          return m
        })
      } catch (err) {
        console.error('标记已读失败:', err)
      }
    }
  }
}
</script>

<style lang="scss" scoped>
/* MD3 消息中心 */
.messages-page {
  min-height: 100vh;
  background: var(--md-surface);
}

/* ========== Tab（MD3 Segmented） ========== */
.tabs-wrap {
  padding: 20rpx 28rpx 4rpx;
  background: var(--md-surface);
  position: sticky;
  top: 0;
  z-index: 10;
}

.tabs {
  display: flex;
  background: var(--md-surface-container-high);
  border-radius: var(--radius-full);
  padding: 6rpx;
  gap: 6rpx;
}

.tab-item {
  flex: 1;
  height: 68rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  font-size: 26rpx;
  color: var(--md-on-surface-variant);
  font-weight: 500;
  border-radius: var(--radius-full);
  transition: all var(--duration-2) var(--ease-emphasized);
  box-sizing: border-box;
}

.tab-item.active {
  background: var(--md-surface-container-lowest);
  color: var(--md-primary);
  font-weight: 700;
  box-shadow: var(--shadow-2);
}

.tab-item:active {
  opacity: 0.7;
}

/* ========== 消息列表 ========== */
.msg-list {
  padding: 20rpx 28rpx;
  box-sizing: border-box;
}

/* 未读提示条 */
.unread-bar {
  margin-bottom: 16rpx;
  padding: 14rpx 24rpx;
  border-radius: var(--radius-full);
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  font-size: 24rpx;
  font-weight: 600;
  text-align: center;
}

/* 空状态 */
.md-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 160rpx 0 60rpx;
}

.md-empty-icon {
  width: 160rpx;
  height: 160rpx;
  border-radius: 50%;
  background: var(--md-surface-container-high);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 32rpx;
}

.md-empty-icon image {
  width: 80rpx;
  height: 80rpx;
  opacity: 0.55;
}

.md-empty-title {
  font-size: 30rpx;
  font-weight: 700;
  color: var(--md-on-surface);
  margin-bottom: 10rpx;
}

.md-empty-desc {
  font-size: 25rpx;
  color: var(--md-on-surface-variant);
}

/* 消息项 */
.msg-item {
  display: flex;
  align-items: center;
  gap: 24rpx;
  padding: 28rpx 24rpx;
  background: var(--md-surface-container-lowest);
  border-radius: var(--radius-lg);
  margin-bottom: 16rpx;
  box-shadow: var(--shadow-1);
  transition: all var(--duration-2) var(--ease-emphasized);
}

.msg-hover {
  transform: scale(0.985);
  background: var(--md-primary-container);
}

.msg-avatar {
  width: 96rpx;
  height: 96rpx;
  border-radius: 50%;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 34rpx;
  font-weight: 700;
  color: var(--md-on-primary);
  box-shadow: var(--shadow-2);
}

.msg-avatar.avatar-driver {
  background: linear-gradient(135deg, #1A5ECB 0%, #3B82F6 100%);
}

.msg-avatar.avatar-sys {
  background: linear-gradient(135deg, #B25E00 0%, #F59E0B 100%);
}

.msg-avatar.avatar-order {
  background: linear-gradient(135deg, #058755 0%, #10B981 100%);
}

.msg-body {
  flex: 1;
  min-width: 0;
}

.msg-name {
  font-size: 30rpx;
  font-weight: 600;
  color: var(--md-on-surface);
  margin-bottom: 8rpx;
}

.msg-preview {
  font-size: 25rpx;
  color: var(--md-on-surface-variant);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.msg-meta {
  flex-shrink: 0;
  text-align: right;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12rpx;
}

.msg-time {
  font-size: 23rpx;
  color: var(--md-on-surface-variant);
  font-family: var(--font-mono);
}

.msg-badge-dot {
  width: 20rpx;
  height: 20rpx;
  border-radius: 50%;
  background: var(--md-error);
  box-shadow: 0 0 0 6rpx var(--md-error-container);
}

/* ========== 安全区 ========== */
.safe-bottom {
  height: calc(156rpx + env(safe-area-inset-bottom, 0px));
}
</style>
