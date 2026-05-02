// app.js 或某个页面的 onLoad 生命周期函数
var api=require("/config/api.js")

App({
  globalData: {
    userInfo: null
  },
  onLaunch() {
    this.checkLoginStatus();
  },
  // 页面 js 中添加
onShareAppMessage() {
  return {
    title: '自定义标题',
    path: '/pages/index/index', // 当前页面路径
    imageUrl: 'https://xxx.com/share.jpg'
  }
},
  checkLoginStatus() {
    // 1. 从本地存储获取 token
    const token = wx.getStorageSync('token');
    const phoneNumber = wx.getStorageSync('phoneNumber');
    if (!token) {
      console.log('未找到本地 Token，跳转登录');
      wx.redirectTo({
        url: '/pages/login/login'  // 跳转到登录页
      });
      return;
    }
    // 2. 有 token，向后台验证
    wx.request({
      url: api.VertifyTokenAPI,  // 替换为你的真实接口
      method: 'POST',
      data: {
        phoneNumber:phoneNumber,
        token: token
      },
      success: (res) => {
        console.log('Token 验证结果：', res.data);

        if (res.data && res.data.success) {
          // Token 有效，返回了用户信息
          const userInfo = res.data.user;
          console.log('用户已登录，用户信息：', userInfo);

          // 可以把用户信息存到全局或页面数据中
          this.globalData.userInfo = userInfo;

          // 跳转到主页
          wx.reLaunch({
            url: '/pages/home/home'  // 主页路径
          });
        } else {
          // Token 无效 / 过期
          console.log('Token无效：', res.data.error);
          wx.showToast({
            title: res.data.error || '登录已过期',
            icon: 'none'
          });

          // 清除本地 token
          wx.removeStorageSync('token');

          // 跳转登录页
          wx.redirectTo({
            url: '/pages/login/login'
          });
        }
      },
      fail: (err) => {
        console.error('验证 Token 请求失败：', err);
        wx.showToast({
          title: '网络错误，请重试',
          icon: 'none'
        });
      }
    });
  }
});
