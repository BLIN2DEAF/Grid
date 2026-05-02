const api = require("../../config/api");
const app = getApp();

Page({
  data: {
    images: [], // { url, progress, fileKey, isUploading }
    location: '获取中...',
    longitude: '',
    latitude: '',
    highwayOptions2: ['宜彝主线', '宜宾西绕', '宜宾南绕','宜威K线','宜威L线'],
    highwayOptions: ['乐宜高速', '乐自高速', '乐山绕城高速'],
    highwayIndex: 0,
    directionOptions: ['上行', '下行', '其他'],
    directionIndex: 0,
    mileage: '',
    description: ''
  },

  onLoad() {},

  onShow() {
    this.getLocation();
  },

  // ======================
  // 1. 定位相关
  // ======================
  getLocation() {
    const that = this;
    wx.getLocation({
      type: 'gcj02',
      isHighAccuracy:true,
      highAccuracyExpireTime:3000,
      success: (res) => {
        const { latitude, longitude } = res;
        that.setData({
          location: `纬度: ${latitude.toFixed(4)}, 经度: ${longitude.toFixed(4)}`,
          longitude:longitude.toFixed(5),
          latitude:latitude.toFixed(5)
        });
        console.log(longitude);
        console.log(latitude);
      },
      fail: () => {
        that.setData({
          location: '获取位置失败，请检查定位权限'
        });
        that.showToast('请授权定位权限以获取位置信息', 'none');
      }
    });
  },

  // ======================
  // 2. 图片相关
  // ======================
  chooseImage() {
    const remainCount = 2 - this.data.images.length;
    if (remainCount <= 0) {
      this.showToast('最多只能上传2张图片');
      return;
    }

    const that = this;
    wx.chooseImage({
      count: remainCount,
      sizeType: ['compressed'],
      sourceType: ['camera'],
      success: (res) => {
        const tempFilePaths = res.tempFilePaths;
        const newImageObjs = tempFilePaths.map((path, idx) => ({
          url: path,
          progress: 0,
          fileKey: null,
          isUploading: true
        }));

        const updatedImages = [...this.data.images, ...newImageObjs];
        that.setData({ images: updatedImages });

        tempFilePaths.forEach((path, idx) => {
          const imageIndex = this.data.images.length - tempFilePaths.length + idx;
          that.compressAndUploadImage(path, imageIndex);
        });
      },
      fail: () => {
        this.showToast('选择图片失败');
      }
    });
  },
  compressAndUploadImage(originalFilePath, imageIndex) {
    const that = this;

    wx.compressImage({
      src: originalFilePath,
      quality: 75,
      success: (compressRes) => {
        console.log('图片压缩成功:', compressRes.tempFilePath);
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

    wx.request({
      url: api.GetuploadPicUrl,
      method: 'POST',
      header: { 'content-type': 'application/json' },
      data: {
        fileName: filePath.split('/').pop()
      },
      success: (res) => {
        if (res.statusCode !== 200 || !res.data?.success) {
          console.error('获取上传URL失败:', res.data);
          that.onImageUploadError(imageIndex, '获取上传链接失败');
          return;
        }

        const { uploadUrl, fileKey, publicUrl } = res.data;
        const fileData = wx.getFileSystemManager().readFileSync(filePath);

        wx.request({
          url: uploadUrl,
          method: 'PUT',
          data: fileData,
          header: { 'Content-Type': 'image/jpeg' },
          success: (uploadRes) => {
            if (uploadRes.statusCode === 200) {
              const updatedImages = [...that.data.images];
              updatedImages[imageIndex] = {
                ...updatedImages[imageIndex],
                url: publicUrl,
                progress: 100,
                fileKey,
                isUploading: false
              };
              that.setData({ images: updatedImages });

              // 调用AI获取描述（可选，根据需求优化调用频率）
              that.callAIApiForDescription(updatedImages);
            } else {
              that.onImageUploadError(imageIndex, '图片上传失败');
            }
          },
          fail: () => {
            that.onImageUploadError(imageIndex, '上传请求失败');
          }
        });
      },
      fail: () => {
        that.onImageUploadError(imageIndex, '请求上传URL失败');
      }
    });
  },

  callAIApiForDescription(images) {
    // 可优化为只传已上传的图片或最新图片
    const that = this;
    wx.request({
      url: api.PicAI,
      method: 'POST',
      data: { img: images },
      success: (res) => {
        if (res.data?.miaosshu) {
          that.setData({ description: res.data.miaosshu });
        }
      },
      fail: () => {
        console.error('AI接口调用失败');
      }
    });
  },

  onImageUploadError(imageIndex, errorMsg) {
    console.error(errorMsg);
    const images = [...this.data.images];
    images[imageIndex] = {
      ...images[imageIndex],
      isUploading: false,
      progress: -1 // 标识失败
    };
    this.setData({ images });
    this.showToast(errorMsg, 'none');
  },

  deleteImage(e) {
    const index = e.currentTarget.dataset.index;

    wx.showModal({
      title: '确认删除',
      content: '确定要删除这张图片吗？',
      success: (res) => {
        if (!res.confirm) return;

        const imageToDelete = this.data.images[index];
        if (!imageToDelete?.fileKey) {
          const images = [...this.data.images];
          images.splice(index, 1);
          this.setData({ images });
          return;
        }

        const that = this;
        wx.request({
          url: api.DeleteCosFile,
          method: 'POST',
          header: { 'content-type': 'application/json' },
          data: { fileKey: imageToDelete.fileKey },
          success: (delRes) => {
            if (delRes.statusCode === 200 && delRes.data?.success) {
              const images = [...this.data.images];
              images.splice(index, 1);
              this.setData({ images });
              this.showToast('删除成功');
            } else {
              this.showToast('云端删除失败', 'none');
            }
          },
          fail: () => {
            this.showToast('删除请求失败', 'none');
          }
        });
      }
    });
  },

  // ======================
  // 3. 表单输入事件
  // ======================
  bindHighwayChange(e) {
    this.setData({ highwayIndex: e.detail.value });
  },

  bindDirectionChange(e) {
    this.setData({ directionIndex: e.detail.value });
  },

  bindMileageInput(e) {
    this.setData({ mileage: e.detail.value });
  },

  bindDescriptionInput(e) {
    this.setData({ description: e.detail.value });
  },

  // ======================
  // 4. 提交表单
  // ======================
  submitForm() {
    const {
      images,
      description,
      location,
      longitude,
      latitude,
      highwayIndex,
      directionIndex,
      mileage
    } = this.data;
  
    if (images.length === 0) {
      this.showToast('请至少上传一张图片');
      return;
    }
  
    if (!longitude || !latitude) {
      this.showToast('未能获取到有效位置信息');
      return;
    }
  
    if (!mileage) {
      this.showToast('请输入当前位置信息');
      return;
    }
    if (!description) {
      this.showToast('请输入风险/病害描述');
      return;
    }
  
    const selectedHighway = this.data.highwayOptions[highwayIndex];
    const selectedDirection = this.data.directionOptions[directionIndex];
  
    const damageLocation = `${selectedHighway} ${selectedDirection} ${mileage}`;
    const reporterId = JSON.parse(app.globalData.userInfo)?.id;
  
    if (!reporterId) {
      this.showToast('用户信息异常，请重新登录');
      return;
    }
  
    const data = {
      description,
      location: damageLocation,
      longitude,
      latitude,
      DamageImages: images.map(img => img.url).filter(Boolean),
      reporter_id: reporterId
    };
  
    // ====================
    // 1. 先显示 Loading
    // ====================
    const that = this;
     that.showLoading(); 
  

  
    wx.request({
      url: api.SaveDamageInfo,
      method: 'POST',
      data,
      success: (res) => {
        console.log('提交成功：', res);
  
        // ====================
        // 2. 先发起跳转（用户看到加载后进入成功页）
        // ====================
        wx.navigateTo({
          url: '/pages/publishSuccess/publishSuccess',
        });
  
        // ====================
        // 3. 延迟执行：隐藏 loading + 重置表单数据
        //    目的是保证跳转已经发生，用户体验更自然
        // ====================
        setTimeout(() => {
          that.hideLoading();
          that.resetForm(); // 清空表单，重置状态
        }, 500); // 延迟 500ms，确保跳转页面已经打开
      },
      fail: (err) => {
        console.error('提交失败：', err);
        that.hideLoading();
        this.showToast('提交失败，请重试', 'none');
      }
    });
  },

  resetForm() {
    this.setData({
      images: [],
      location: '获取中...',
      longitude: '',
      latitude: '',
      highwayIndex: 0,
      directionIndex: 0,
      mileage: '',
      description: ''
    });
    this.getLocation();
  },

  // ======================
  // 5. 工具方法
  // ======================
  showToast(title, icon = 'none') {
    wx.showToast({ title, icon });
  },

  showLoading(title = '提交中...') {
    wx.showLoading({ title });
  },

  hideLoading() {
    wx.hideLoading();
  }
});