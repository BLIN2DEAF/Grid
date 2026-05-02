const api = require("../../config/api")
const app = getApp();
Page({
  data: {
    name: '用户姓名',
    role: '用户角色',
    company:'公司',
    grid:'',
    hasUserInfo: false // 是否已获取用户信息
  },

  onLoad() {
    console.log('页面加载');
    this.loadUserInfo(); // 尝试加载用户信息
  },

  // 尝试加载用户信息（从缓存或重新获取）
  loadUserInfo() {
    // 1. 先尝试从缓存获取
        const app = getApp();
        if (app.globalData) {
          console.log(app.globalData.userInfo)
          this.setData({
            name:JSON.parse(app.globalData.userInfo).userName,
            role:JSON.parse(app.globalData.userInfo).status,
            company:JSON.parse(app.globalData.userInfo).company,
            grid:JSON.parse(app.globalData.userInfo).grid
          })
        }
  },

  // 手动刷新用户信息（可绑定到按钮）
  onRefreshUserInfo() {
    this.getUserProfile();
  },

  // 注销登录
  handleLogout() {
    wx.showModal({
      title: '确认注销',
      content: '确定要注销登录吗？',
      confirmColor: '#ff4757',
      success: (res) => {
        if (res.confirm) {
          this.performLogout();
        }
      }
    });
  },

  performLogout() {
    wx.request({
      url: api.deleteToken,
      method:"POST",
      data:{
        phoneNum:JSON.parse(app.globalData.userInfo).phoneNumber
      },
      success(res){
        console.log(res)
      }
    })
    wx.removeStorageSync('userInfo');
    if (app.globalData) {
      app.globalData.userInfo = null;
    }
    
    wx.showToast({
      title: '已注销登录',
      icon: 'success'
    });
    
    setTimeout(() => {
      wx.redirectTo({
        url: '/pages/login/login'
      });
    }, 1500);
  }
});