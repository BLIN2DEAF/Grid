const api = require("../../config/api");
const app = getApp();

Page({
  data: {
    id: '',
    text: '',//病害情况
    images: [], 
    location:'',
    description: ''//整改方法
  },

  onLoad(options) {
    console.log('页面参数:', options);
    this.setData({ 
      id: options.id || '',
      text: options.text || '',
      location:options.location||''
    });
  },

  onShow() {
    // 如果你后续需要定位，可以再放开 getLocation()
    // 目前你data里没有location相关字段，所以先注释掉
    // this.getLocation();
  },

  // ======================
  // 1. 图片相关（核心功能保留）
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
      sourceType: ['camera','album'], // 如需相册，可加 ['camera', 'album']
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

        // 修复索引计算
        tempFilePaths.forEach((path, idx) => {
          const imageIndex = updatedImages.length - tempFilePaths.length + idx;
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
      quality: 80,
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

              // 只把上传成功且非上传中的图片传给AI
              const uploadedImages = updatedImages.filter(img => img.url && !img.isUploading);
              that.callAIApiForDescription(uploadedImages);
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
    if (!images.length) return;

    const that = this;
    wx.request({
      url: api.PicAI2,
      method: 'POST',
      data: {
        img: images,
        text: that.data.text
      },
      success: (res) => {
        if (res.data?.miaosshu) {
          that.setData({ description: res.data.miaosshu });
        }
      },
      fail: (err) => {
        console.error('AI接口调用失败:', err);
      }
    });
  },

  onImageUploadError(imageIndex, errorMsg) {
    console.error(errorMsg);
    const images = [...this.data.images];
    images[imageIndex] = {
      ...images[imageIndex],
      isUploading: false,
      progress: -1 // 标记失败
    };
    this.setData({ images });
    this.showToast(errorMsg, 'none');
  },

  deleteImage(e) {
    const index = e.currentTarget.dataset.index;
    if (index === undefined || index < 0 || index >= this.data.images.length) return;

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
  // 2. 表单输入（仅保留你data中的字段）
  // ======================
  bindDescriptionInput(e) {
    this.setData({ description: e.detail.value });
  },

  bindTextInput(e) {
    this.setData({ text: e.detail.value });
  },

  // ======================
  // 3. 提交表单（精简，只用你自己的 data 字段）
  // ======================
  submitForm() {
    const { id, text, images, description } = this.data;
    // ======================
    // 1. 校验必填字段
    // ======================
    if (!id || id.trim() === '') {
      this.showToast('整改记录ID不能为空，请检查页面参数');
      return;
    }
  
    if (!text || text.trim() === '') {
      this.showToast('请输入文本信息');
      return;
    }
  
    if (!images || images.length === 0) {
      this.showToast('请至少上传一张图片');
      return;
    }
  
    if (!description || description.trim() === '') {
      this.showToast('请输入风险/病害描述');
      return;
    }
  
    // ======================
    // 2. 校验通过，继续提交
    // ======================
  
    const disposer_id = JSON.parse(app.globalData.userInfo)?.id;
    if (!disposer_id) {
      this.showToast('用户信息异常，请重新登录');
      return;
    }
  
    const data = {
      DisposeMethod: description,
      DisposeImages: images.map(img => img.url).filter(Boolean),
      disposer_id: disposer_id,
    };
  
    console.log('提交的数据:', data);
  
    const that = this;
    that.showLoading();
  
    // 注意：这里你用的是 PUT 方法，url 是 api.SaveDisposeInfo + id
    wx.request({
      url: api.SaveDisposeInfo + id,
      method: 'PUT',
      data,
      success: (res) => {
        console.log('提交成功:', res.data);
        wx.switchTab({
          url: '/pages/home/home',
        });
        setTimeout(() => {
          that.hideLoading();
          that.resetForm();
        }, 500);
      },
      fail: (err) => {
        console.error('提交失败:', err);
        that.hideLoading();
        this.showToast('提交失败，请重试', 'none');
      }
    });
  },

  resetForm() {
    this.setData({
      text: '',
      images: [],
      description: ''
    });
    // 不再调用 getLocation()，因为 data 中没有 location 字段
  },

  // ======================
  // 4. 工具方法
  // ======================
  showToast(title, icon = 'none') {
    wx.showToast({ title, icon });
  },

  showLoading(title = '提交中...') {
    wx.showLoading({ title });
  },

  hideLoading() {
    wx.hideLoading();
  },
  goBack() {
    wx.navigateBack();
  }
});