// 聊天页面
const app = getApp();

Page({
  data: {
    messages: [],
    inputMessage: '',
    channels: [
      { id: 'world', name: '世界', active: true },
      { id: 'alliance', name: '联盟', active: false }
    ],
    currentChannel: 'world'
  },

  onLoad() {
    this.setupEventHandlers();
    this.loadHistory();
  },

  onShow() {
    // 页面显示时滚动到底部
    this.scrollToBottom();
  },

  // 设置事件处理器
  setupEventHandlers() {
    const client = app.globalData.gameClient;

    client.on('chatBroadcast', (data) => {
      if (data.channel === this.data.currentChannel) {
        this.addMessage({
          username: data.username,
          content: data.content,
          time: this.formatTime(data.timestamp),
          isSelf: data.player_id === (app.globalData.playerData?.player_id)
        });
      }
    });
  },

  // 加载历史消息（模拟）
  loadHistory() {
    // 这里可以从本地存储或服务器加载历史消息
    const history = wx.getStorageSync('chat_history_' + this.data.currentChannel) || [];
    this.setData({ messages: history });
  },

  // 切换频道
  switchChannel(e) {
    const channelId = e.currentTarget.dataset.id;
    const channels = this.data.channels.map(c => ({
      ...c,
      active: c.id === channelId
    }));
    
    this.setData({
      currentChannel: channelId,
      channels: channels,
      messages: []
    });
    
    this.loadHistory();
  },

  // 输入消息
  onInput(e) {
    this.setData({ inputMessage: e.detail.value });
  },

  // 发送消息
  sendMessage() {
    const { inputMessage, currentChannel } = this.data;
    if (!inputMessage.trim()) return;

    const client = app.globalData.gameClient;
    client.chat(inputMessage, currentChannel);

    // 添加自己的消息到列表
    this.addMessage({
      username: app.globalData.playerData?.username || '我',
      content: inputMessage,
      time: this.formatTime(Date.now() / 1000),
      isSelf: true
    });

    this.setData({ inputMessage: '' });
  },

  // 添加消息
  addMessage(msg) {
    const messages = [...this.data.messages, msg];
    // 只保留最近100条
    if (messages.length > 100) {
      messages.shift();
    }
    this.setData({ messages });
    this.scrollToBottom();
    
    // 保存到本地
    wx.setStorageSync('chat_history_' + this.data.currentChannel, messages);
  },

  // 滚动到底部
  scrollToBottom() {
    wx.createSelectorQuery()
      .select('#message-list')
      .boundingClientRect(rect => {
        wx.pageScrollTo({
          scrollTop: rect.height
        });
      })
      .exec();
  },

  // 格式化时间
  formatTime(timestamp) {
    const date = new Date(timestamp * 1000);
    return date.getHours().toString().padStart(2, '0') + ':' +
           date.getMinutes().toString().padStart(2, '0');
  }
});
