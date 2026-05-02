var api = require("../../config/api.js")
var app=getApp()
Page({
  data: {
    phoneNumber: '',
    verifyCode: '',
    canGetCode: false,
    canLogin: false,
    codeBtnText: '获取验证码',
    countdown: 0,
    timer: null,
  },

  onLoad() {
    this.checkInputStatus();
  },

  onUnload() {
    // 清除定时器
    if (this.data.timer) {
      clearInterval(this.data.timer);
    }
  },

  // 监听手机号输入
  onPhoneInput(e) {
    this.setData({
      phoneNumber: e.detail.value
    });
    this.checkInputStatus();
  },

  // 监听验证码输入
  onCodeInput(e) {
    this.setData({
      verifyCode: e.detail.value
    });
    this.checkInputStatus();
  },

  // 检查输入状态，控制按钮可用性
  checkInputStatus() {
    const phoneReg = /^1[3-9]\d{9}$/;
    const canGetCode = phoneReg.test(this.data.phoneNumber) && this.data.countdown === 0;
    const canLogin = phoneReg.test(this.data.phoneNumber) && this.data.verifyCode.length === 4;

    this.setData({
      canGetCode,
      canLogin
    });
  },

  // 获取验证码
  getVerifyCode() {
    if (!this.data.canGetCode || this.data.countdown > 0) {
      return;
    }

    const phoneNumber = this.data.phoneNumber;
    const phoneReg = /^1[3-9]\d{9}$/;

    if (!phoneReg.test(phoneNumber)) {
      wx.showToast({
        title: '请输入正确的手机号',
        icon: 'none'
      });
      return;
    }

    // 这里应该调用获取验证码的API
    console.log('获取验证码，手机号：', phoneNumber);
    wx.request({
      url: api.VertifyCodeAPI+'?phoneNumber='+this.data.phoneNumber,
      method:'GET',
      success(res){

      }
    })
    // 显示成功提示


    // 开始倒计时
    this.startCountdown();
  },

  // 开始倒计时
  startCountdown() {
    let countdown = 60;
    const timer = setInterval(() => {
      countdown--;
      let codeBtnText = `${countdown}s后重发`;
      
      if (countdown <= 0) {
        codeBtnText = '获取验证码';
        clearInterval(timer);
      }

      this.setData({
        countdown,
        codeBtnText,
        canGetCode: countdown <= 0
      });
    }, 1000);

    this.setData({
      timer
    });
  },
// 其他代码保持不变，包括 data、onLoad、onUnload、onPhoneInput、onCodeInput、checkInputStatus、getVerifyCode、startCountdown

// ✅ 重点修改：login 函数
login() {
  if (!this.data.canLogin) {
    return;
  }

  const phoneNumber = this.data.phoneNumber;
  const verifyCode = this.data.verifyCode;

  // 简单验证
  const phoneReg = /^1[3-9]\d{9}$/;
  if (!phoneReg.test(phoneNumber)) {
    wx.showToast({
      title: '请输入正确的手机号',
      icon: 'none'
    });
    return;
  }
  if (verifyCode.length !== 4) {
    wx.showToast({
      title: '请输入4位验证码',
      icon: 'none'
    });
    return;
  }

  // 显示加载中
  wx.showLoading({
    title: '登录中...'
  });

  // ✅ 关键：调用 wx.login 获取 code（微信登录凭证）
  wx.login({
    success: (res) => {
      if (res.code) {
        // 🟢 拿到了微信登录凭证 code，可以发送到后端
        // 📤 发送到你的登录 API，带上：
        // - 手机号 (phoneNumber)
        // - 验证码 (verifyCode)
        // - 微信登录凭证 (wxLoginCode)
        wx.request({
          url: api.LogAPI, // 你的登录接口地址
          method: 'POST',
          data: {
            phoneNumber: phoneNumber,
            verifyCode: verifyCode,
            wxLoginCode: res.code  // 🔐 新增：微信登录凭证
          },
          dataType: 'json',
          success: (loginRes) => {
            wx.hideLoading();

            if (loginRes.data.error) {
              wx.showToast({
                title: loginRes.data.error,
                icon: 'none'
              });
            } else if (loginRes.data.res) {
              console.log('登录成功，返回用户信息：', loginRes.data.res);

              // 保存用户信息和 token
              const userInfo = loginRes.data.res;
              app.globalData.userInfo = JSON.stringify(userInfo); // 不建议直接存 JSON.stringify
              wx.setStorageSync('token', userInfo.token);
              wx.setStorageSync('phoneNumber', phoneNumber);

              wx.showToast({
                title: '登录成功',
                icon: 'success'
              });

              // 跳转到首页
              wx.switchTab({
                url: '/pages/home/home'
              });
            }
          },
          fail: (err) => {
            wx.hideLoading();
            console.error('登录请求失败：', err);
            wx.showToast({
              title: '登录失败，请重试',
              icon: 'none'
            });
          }
        });

      } else {
        wx.hideLoading();
        wx.showToast({
          title: '微信登录失败',
          icon: 'none'
        });
        console.error('wx.login 失败：', res.errMsg);
      }
    },
    fail: (err) => {
      wx.hideLoading();
      wx.showToast({
        title: '微信登录异常',
        icon: 'none'
      });
      console.error('wx.login 调用失败：', err);
    }
  });
}
  // 登录
  // login() {
  //   console.log(api.LogAPI)
  //   if (!this.data.canLogin) {
  //     return;
  //   }
  //   const { phoneNumber, verifyCode } = this.data;

  //   // 简单验证
  //   if (verifyCode.length !== 4) {
  //     wx.showToast({
  //       title: '请输入4位验证码',
  //       icon: 'none'
  //     });
  //     return;
  //   }

  //   // 显示登录信息
  //   console.log('登录信息：', {
  //     phoneNumber,
  //     verifyCode
  //   });
  //   //后台发送信息
  //   wx.request({
  //     url: api.LogAPI,
  //     data:{
  //       phoneNumber:this.data.phoneNumber,
  //       verifyCode:this.data.verifyCode
  //     },
  //     method:'POST',
  //     dataType:'json',
  //     success(res){
  //       console.log(res.data)
  //       if(res.data.error){
  //         wx.showToast({
  //           title: res.data.error,
  //           icon:'error'
  //         })
  //       }
  //       if(res.data.res){
  //         console.log(res.data.res.token)
  //         app.globalData.userInfo=JSON.stringify(res.data.res)
  //         wx.setStorageSync('token', res.data.res.token);
  //         wx.setStorageSync('phoneNumber', phoneNumber);
  //         wx.hideLoading();
  //         wx.showToast({
  //           title: '登录成功',
  //           icon: 'success'
  //         });
  //         wx.switchTab({
  //         url: '/pages/home/home'
  //       });
  //       }
  //     },
  //     fail(){}
  //   })
  //   // 显示加载中
  //   wx.showLoading({
  //     title: '登录中...'
  //   });
  // }
});