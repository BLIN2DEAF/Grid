const api = require("../../config/api");
const app = getApp();

Page({
  data: {
    spot: {},
    serverImages: [],
    uploadImages: [], // 格式: { url, progress, fileKey, isUploading }
    remark: "无异常",

    nfcChecking: false,
    nfcAdapter: null,
    nfcDiscoveredHandler: null,
    nfcText: "触碰NFC卡",
    
    // 添加提交状态
    isSubmitting: false,
    showSuccessAnimation: false,
    
    actual_longitude: null,
    actual_latitude: null,
    
    userInfo: null
  },

  /* ================== 页面初始化 ================== */
  onLoad(options) {
    console.log('接收到的options:', options);
    
    if (!options.data) {
      wx.showModal({
        title: '错误',
        content: '未获取到点位信息',
        showCancel: false,
        success: () => this.goBack()
      });
      return;
    }
    
    let spot;
    try {
      const decodedData = decodeURIComponent(options.data);
      spot = JSON.parse(decodedData);
      
      // 修复ID问题
      if (spot.id) {
        const originalId = spot.id.toString();
        if (originalId.length === 6 && originalId.startsWith('1000')) {
          spot.id = parseInt(originalId.substring(4));
        } else {
          spot.id = parseInt(originalId);
        }
      }
      
    } catch (err) {
      console.error('解析点位信息失败:', err);
      wx.showModal({
        title: '错误',
        content: '点位信息格式错误',
        showCancel: false,
        success: () => this.goBack()
      });
      return;
    }

    const serverImages = Array.isArray(spot.images)
      ? spot.images.map(i => typeof i === "string" ? i : i.url)
      : [];

    const userInfo = app.globalData.userInfo;
    if (!userInfo) {
      wx.showModal({
        title: '提示',
        content: '请先登录',
        showCancel: false,
        success: (res) => res.confirm && this.goBack()
      });
      return;
    }

    this.setData({ 
      spot, 
      serverImages,
      userInfo 
    });
  },

  /* ================== 返回功能 ================== */
  goBack() {
    // 返回地图页面
    wx.navigateBack({
      delta: 1
    });
  },

  /* ================== 图片处理 ================== */
  chooseImage() {
    const remainCount = 4 - this.data.uploadImages.length;
    if (remainCount <= 0) {
      wx.showToast({ title: "最多上传4张", icon: "none" });
      return;
    }

    const that = this;
    wx.chooseImage({
      count: remainCount,
      sizeType: ['compressed'],
      sourceType: ['camera', 'album'],
      success: (res) => {
        const tempFilePaths = res.tempFilePaths;
        const newImageObjs = tempFilePaths.map((path, idx) => ({
          url: path,
          progress: 0,
          fileKey: null,
          isUploading: true
        }));

        const updatedImages = [...this.data.uploadImages, ...newImageObjs];
        that.setData({ uploadImages: updatedImages });

        tempFilePaths.forEach((path, idx) => {
          const imageIndex = this.data.uploadImages.length - tempFilePaths.length + idx;
          that.compressAndUploadImage(path, imageIndex);
        });
      },
      fail: () => this.showToast('选择图片失败')
    });
  },

  compressAndUploadImage(originalFilePath, imageIndex) {
    const that = this;

    wx.compressImage({
      src: originalFilePath,
      quality: 80,
      success: (compressRes) => {
        that.doUpload(compressRes.tempFilePath, imageIndex);
      },
      fail: (err) => {
        console.warn('图片压缩失败，尝试上传原图:', err);
        that.doUpload(originalFilePath, imageIndex);
      }
    });
  },

  doUpload(filePath, imageIndex) {
    const that = this;
    
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 8);
    const ext = filePath.split('.').pop() || 'jpg';
    const fileName = `clockin/${this.data.spot.id}/${timestamp}_${randomStr}.${ext}`;

    wx.request({
      url: api.GetuploadPicUrl,
      method: 'POST',
      header: { 'content-type': 'application/json' },
      data: { fileName: fileName },
      success: (res) => {
        if (res.statusCode !== 200 || !res.data?.success) {
          that.onImageUploadError(imageIndex, '获取上传链接失败');
          return;
        }

        const { uploadUrl, fileKey, publicUrl } = res.data;
        const fileData = wx.getFileSystemManager().readFileSync(filePath);
        
        const updatedImages = [...that.data.uploadImages];
        updatedImages[imageIndex] = {
          ...updatedImages[imageIndex],
          fileKey: fileKey,
          progress: 30,
          isUploading: true
        };
        that.setData({ uploadImages: updatedImages });

        wx.request({
          url: uploadUrl,
          method: 'PUT',
          data: fileData,
          header: { 'Content-Type': 'image/jpeg' },
          success: (uploadRes) => {
            if (uploadRes.statusCode === 200 || uploadRes.statusCode === 204) {
              const finalImages = [...that.data.uploadImages];
              finalImages[imageIndex] = {
                ...finalImages[imageIndex],
                url: publicUrl,
                progress: 100,
                isUploading: false
              };
              that.setData({ uploadImages: finalImages });
            } else {
              that.onImageUploadError(imageIndex, '图片上传失败');
            }
          },
          fail: (err) => {
            that.onImageUploadError(imageIndex, '上传请求失败');
          }
        });
      },
      fail: (err) => {
        that.onImageUploadError(imageIndex, '请求上传URL失败');
      }
    });
  },

  onImageUploadError(imageIndex, errorMsg) {
    console.error(errorMsg);
    const uploadImages = [...this.data.uploadImages];
    uploadImages[imageIndex] = {
      ...uploadImages[imageIndex],
      isUploading: false,
      progress: -1
    };
    this.setData({ uploadImages });
    this.showToast(errorMsg, 'none');
  },

  deleteImage(e) {
    const index = e.currentTarget.dataset.index;
    const imageToDelete = this.data.uploadImages[index];
  
    wx.showModal({
      title: '确认删除',
      content: '确定要删除这张图片吗？',
      success: (res) => {
        if (!res.confirm) return;
  
        const removeLocalImage = () => {
          const uploadImages = [...this.data.uploadImages];
          uploadImages.splice(index, 1);
          this.setData({ uploadImages });
        };
  
        if (imageToDelete?.fileKey) {
          wx.request({
            url: api.DeleteCosFile,
            method: 'POST',
            header: { 'content-type': 'application/json' },
            data: { fileKey: imageToDelete.fileKey },
            success: (delRes) => {
              // ✅ COS 删除成功的正确判断
              if (delRes.statusCode === 200 || delRes.statusCode === 204) {
                removeLocalImage();
                this.showToast('删除成功');
              } else {
                // 理论上很少发生
                removeLocalImage();
                this.showToast('云端状态异常，已移除本地', 'none');
              }
            },
            fail: () => {
              // ❗只在真正网络失败时提示
              removeLocalImage();
              this.showToast('网络异常，已移除本地', 'none');
            }
          });
        } else {
          // 本地未上传完成的图片
          removeLocalImage();
        }
      }
    });
  },  

  previewImage(e) {
    const { src, from } = e.currentTarget.dataset;
    const urls = from === "server" 
      ? this.data.serverImages 
      : this.data.uploadImages.filter(img => img.url && img.progress === 100).map(img => img.url);
    
    wx.previewImage({ 
      current: src, 
      urls 
    });
  },

  onRemarkInput(e) {
    this.setData({ remark: e.detail.value });
  },

  /* ================== NFC ================== */
  startNFCCheck() {
    if (this.data.nfcChecking || this.data.isSubmitting) return;

    let nfcAdapter;
    try {
      nfcAdapter = wx.getNFCAdapter();
    } catch {
      return this.nfcFail("设备不支持NFC");
    }

    this.setData({ 
      nfcChecking: true, 
      nfcText: "靠近NFC卡", 
      nfcAdapter 
    });

    const handler = res => {
      const uid = this.parseUID(res.id);
      nfcAdapter.stopDiscovery();
      uid ? this.verifyNFC(uid) : this.nfcFail("读取卡号失败");
    };

    nfcAdapter.onDiscovered(handler);
    this.setData({ nfcDiscoveredHandler: handler });

    nfcAdapter.startDiscovery({
      success: () => wx.showToast({ 
        title: "靠近NFC卡", 
        icon: "none" 
      }),
      fail: (err) => {
        console.error("NFC启动失败:", err);
        let errorMsg = "请开启NFC功能";
        if (err.errCode === 13000) errorMsg = "设备不支持NFC";
        else if (err.errCode === 13019) errorMsg = "请授权使用NFC功能";
        this.nfcFail(errorMsg);
      }
    });
  },

  parseUID(id) {
    if (!id) return "";
    
    let byteArray = [];
    if (Array.isArray(id)) {
      byteArray = id;
    } else if (id instanceof ArrayBuffer) {
      byteArray = [...new Uint8Array(id)];
    } else if (typeof id === 'string') {
      return id;
    }
    
    return byteArray.map(b => b.toString(16).padStart(2, "0").toUpperCase()).join(":");
  },

  verifyNFC(uid) {
    const read = uid.replace(/:/g, "").toUpperCase().trim();
    const db = (this.data.spot.NFC_id || "").replace(/:/g, "").toUpperCase().trim();

    console.log("NFC验证 - 读取:", read, "数据库:", db);

    if (read === db && db !== "") {
      this.nfcSuccess();
    } else {
      this.nfcFail("NFC卡与该点位不匹配，请到正确点位打卡！");
    }
  },

  nfcSuccess() {
    this.setData({
      nfcChecking: false,
      nfcText: "正在提交",
      isSubmitting: true
    });

    if (this.data.nfcAdapter) {
      this.data.nfcAdapter.stopDiscovery();
    }

    wx.getLocation({
      type: "gcj02",
      isHighAccuracy: true,
      highAccuracyExpireTime: 3000,
      success: res => {
        this.setData({
          actual_longitude: res.longitude.toFixed(6),
          actual_latitude: res.latitude.toFixed(6)
        });
        
        const uploadingImages = this.data.uploadImages.filter(img => img.isUploading);
        if (uploadingImages.length > 0) {
          wx.showModal({
            title: '提示',
            content: '有图片正在上传，请等待上传完成',
            showCancel: false,
            confirmText: '确定',
            success: () => {
              this.setData({ 
                nfcText: "触碰NFC卡",
                isSubmitting: false
              });
            }
          });
          return;
        }
        
        this.submitClockinData();
      },
      fail: () => {
        console.warn('获取位置失败，使用点位默认位置');
        this.setData({
          actual_longitude: this.data.spot.longitude,
          actual_latitude: this.data.spot.latitude
        });
        
        const uploadingImages = this.data.uploadImages.filter(img => img.isUploading);
        if (uploadingImages.length > 0) {
          wx.showModal({
            title: '提示',
            content: '有图片正在上传，请等待上传完成',
            showCancel: false,
            confirmText: '确定',
            success: () => {
              this.setData({ 
                nfcText: "触碰NFC卡",
                isSubmitting: false
              });
            }
          });
          return;
        }
        
        this.submitClockinData();
      }
    });
  },

  nfcFail(msg) {
    this.cleanupNFC();
    wx.showModal({ 
      title: "打卡失败", 
      content: msg, 
      showCancel: false,
      confirmText: "确定"
    });
  },

  cleanupNFC() {
    const { nfcAdapter, nfcDiscoveredHandler } = this.data;
    if (nfcAdapter && nfcDiscoveredHandler) {
      nfcAdapter.offDiscovered(nfcDiscoveredHandler);
      nfcAdapter.stopDiscovery();
    }
    this.setData({ 
      nfcChecking: false, 
      nfcText: "触碰NFC卡",
      isSubmitting: false
    });
  },

  /* ================== 打卡提交 ================== */
  submitClockinData() {
    const uploadedImages = this.data.uploadImages
      .filter(img => img.url && img.progress === 100)
      .map(img => img.url);

    console.log("上传成功的图片:", uploadedImages);

    const userInfo = JSON.parse(this.data.userInfo);
    console.log('用户信息id'+userInfo)
    if (!userInfo || !userInfo.id) {
      this.showToast("用户信息无效，请重新登录", "none");
      this.setData({ 
        nfcText: "触碰NFC卡",
        isSubmitting: false
      });
      return;
    }

    let spotId = parseInt(this.data.spot.id);
    if (spotId > 400000) {
      spotId = spotId - 400000;
    } else if (spotId > 300000) {
      spotId = spotId - 300000;
    } else if (spotId > 200000) {
      spotId = spotId - 200000;
    } else if (spotId > 100000) {
      spotId = spotId - 100000;
    }
    if (isNaN(spotId)) {
      this.showToast("点位ID格式错误", "none");
      this.setData({ 
        nfcText: "触碰NFC卡",
        isSubmitting: false
      });
      return;
    }

    const clockinData = {
      spot_id: spotId,
      user_id: userInfo.id,
      remark: this.data.remark,
      images: uploadedImages,
      nfc_id: this.data.spot.NFC_id || this.data.spot.nfc_id,
      actual_longitude: this.data.actual_longitude || this.data.spot.longitude,
      actual_latitude: this.data.actual_latitude || this.data.spot.latitude
    };

    console.log("提交打卡数据:", JSON.stringify(clockinData, null, 2));

    wx.request({
      url: api.CreateClockinRecord,
      method: "POST",
      header: {
        "Content-Type": "application/json",
        "Authorization": app.globalData.token ? `Bearer ${app.globalData.token}` : ''
      },
      data: clockinData,
      success: (res) => {
        console.log("提交打卡响应:", res.data);
        
        this.setData({ isSubmitting: false });
        
        if (res.statusCode === 201 || (res.data && res.data.success)) {
          // 显示成功动画
          this.setData({ showSuccessAnimation: true });
          
          // 2秒后显示成功弹窗
          setTimeout(() => {
            this.setData({ showSuccessAnimation: false });
            wx.showModal({
              title: "打卡成功",
              showCancel: false,
              confirmText: "返回地图",
              success: () => this.goToMap()
            });
          }, 2000);
          
        } else {
          const errorMsg = res.data?.error || res.data?.message || "打卡失败";
          this.showToast(errorMsg, "none");
          this.setData({ 
            nfcText: "触碰NFC卡",
            isSubmitting: false
          });
        }
      },
      fail: (err) => {
        console.error("提交失败:", err);
        this.showToast("网络请求失败，请检查网络连接", "none");
        this.setData({ 
          nfcText: "触碰NFC卡",
          isSubmitting: false
        });
      }
    });
  },

  goToMap() {
    wx.switchTab({ 
      url: "/pages/home/home" 
    });
  },

  onUnload() {
    this.cleanupNFC();
  },

  /* ================== 工具方法 ================== */
  showToast(title, icon = 'none') {
    wx.showToast({ title, icon });
  },

  showLoading(title = '处理中...') {
    wx.showLoading({ title, mask: true });
  },

  hideLoading() {
    wx.hideLoading();
  },
  // 添加这个函数

});