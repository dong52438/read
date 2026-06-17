#!/usr/bin/env python3
"""修复 MusicPlayer.vue，关闭自动播放"""
import re

filepath = '/root/shuati/frontend/src/components/MusicPlayer.vue'

with open(filepath, 'r') as f:
    content = f.read()

# 要删除的自动播放代码块（匹配服务器上当前的内容，注释已被sed改过）
old_block = '''  // ===== 不再自动播放音乐，用户需手动点击播放 =====
  attemptAutoPlay()

  // 监听用户首次交互，用于处理浏览器自动播放策略
  firstInteractionHandler.value = () => {
    if (userInteracted.value) return
    userInteracted.value = true
    if (autoPlayAttempted.value && !isPlaying.value) {
      const audio = audioRef.value
      if (audio) {
        audio.play().then(() => {
          isPlaying.value = true
          localStorage.setItem('music-playing', 'true')
        }).catch(() => {})
      }
    }
    document.removeEventListener('click', firstInteractionHandler.value)
    document.removeEventListener('touchstart', firstInteractionHandler.value)
    document.removeEventListener('keydown', firstInteractionHandler.value)
  }
  document.addEventListener('click', firstInteractionHandler.value)
  document.addEventListener('touchstart', firstInteractionHandler.value)
  document.addEventListener('keydown', firstInteractionHandler.value)'''

new_block = '''  // ===== 不再自动播放音乐，用户需手动点击播放 ====='''

if old_block in content:
    content = content.replace(old_block, new_block)
    with open(filepath, 'w') as f:
        f.write(content)
    print('✅ 修改成功！已关闭自动播放')
elif '不再自动播放音乐' in content and 'attemptAutoPlay' not in content:
    print('✅ 已修改过，无需重复修改')
else:
    print('❌ 未找到匹配内容，请检查文件')
    # 打印相关行帮助调试
    lines = content.split('\n')
    for i, line in enumerate(lines):
        if '自动播放' in line or 'attemptAutoPlay' in line or 'firstInteractionHandler' in line:
            print(f'  {i+1}: {line}')
