import 'dart:convert';
import 'package:flutter/material.dart';
import '../services/api_config.dart';

class MessageBoardPage extends StatefulWidget {
  const MessageBoardPage({super.key});

  @override
  State<MessageBoardPage> createState() => _MessageBoardPageState();
}

class _MessageBoardPageState extends State<MessageBoardPage> {
  List<dynamic> _messages = [];
  bool _loading = true;
  bool _showNewMessage = false;
  bool _submitting = false;
  final _newContentController = TextEditingController();
  final Map<int, TextEditingController> _replyControllers = {};
  final Map<int, bool> _replyingMap = {};

  // 嵌套回复相关
  int? _nestedReplyFeedbackId;
  int? _nestedReplyId;
  String _nestedReplyNickname = '';
  final _nestedReplyController = TextEditingController();
  bool _nestedReplying = false;

  @override
  void initState() {
    super.initState();
    _fetchMessages();
  }

  @override
  void dispose() {
    _newContentController.dispose();
    _nestedReplyController.dispose();
    for (final c in _replyControllers.values) {
      c.dispose();
    }
    super.dispose();
  }

  String _maskPhone(String? phone) {
    if (phone == null || phone.isEmpty) return '';
    if (phone.length == 11 && RegExp(r'^\d{11}$').hasMatch(phone)) {
      return '${phone.substring(0, 3)}****${phone.substring(7)}';
    }
    return phone;
  }

  String _formatTime(String? dateStr) {
    if (dateStr == null || dateStr.isEmpty) return '';
    final d = DateTime.tryParse(dateStr);
    if (d == null) return '';
    final now = DateTime.now();
    final diff = now.difference(d);

    if (diff.inMinutes < 1) return '刚刚';
    if (diff.inMinutes < 60) return '${diff.inMinutes}分钟前';
    if (diff.inHours < 24) return '${diff.inHours}小时前';
    if (diff.inDays == 1) return '昨天 ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
    if (d.year == now.year) {
      return '${d.month}/${d.day} ${d.hour.toString().padLeft(2, '0')}:${d.minute.toString().padLeft(2, '0')}';
    }
    return '${d.year}/${d.month}/${d.day}';
  }

  Future<void> _fetchMessages() async {
    setState(() => _loading = true);
    try {
      final res = await ApiConfig.get('/api/feedback');
      if (res['code'] == 200 && mounted) {
        setState(() => _messages = res['data'] ?? []);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('加载留言失败: $e'), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _submitMessage() async {
    final content = _newContentController.text.trim();
    if (content.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('请输入留言内容'), backgroundColor: Colors.orange),
      );
      return;
    }

    setState(() => _submitting = true);
    try {
      final res = await ApiConfig.post('/api/feedback', body: {'content': content});
      if (res['code'] == 200) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('留言已发布！'), backgroundColor: Colors.green),
          );
          _newContentController.clear();
          setState(() => _showNewMessage = false);
          _fetchMessages();
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(res['message'] ?? '发布失败'), backgroundColor: Colors.red),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('发布失败: $e'), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _replyToMessage(int feedbackId) async {
    final controller = _replyControllers[feedbackId];
    if (controller == null || controller.text.trim().isEmpty) return;

    setState(() => _replyingMap[feedbackId] = true);
    try {
      final res = await ApiConfig.post('/api/feedback/$feedbackId/reply', body: {
        'content': controller.text.trim(),
      });
      if (res['code'] == 200) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('回复成功'), backgroundColor: Colors.green),
          );
          controller.clear();
          _fetchMessages();
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(res['message'] ?? '回复失败'), backgroundColor: Colors.red),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('回复失败: $e'), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _replyingMap[feedbackId] = false);
    }
  }

  void _startNestedReply(int feedbackId, Map reply) {
    setState(() {
      _nestedReplyFeedbackId = feedbackId;
      _nestedReplyId = reply['id'];
      _nestedReplyNickname = reply['nickname'] ?? '未知用户';
      _nestedReplyController.clear();
    });
  }

  void _cancelNestedReply() {
    setState(() {
      _nestedReplyFeedbackId = null;
      _nestedReplyId = null;
      _nestedReplyNickname = '';
      _nestedReplyController.clear();
    });
  }

  Future<void> _submitNestedReply(int feedbackId) async {
    final content = _nestedReplyController.text.trim();
    if (content.isEmpty || _nestedReplyId == null) return;

    setState(() => _nestedReplying = true);
    try {
      final res = await ApiConfig.post('/api/feedback/$feedbackId/reply', body: {
        'content': content,
        'parent_reply_id': _nestedReplyId,
      });
      if (res['code'] == 200) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('回复成功'), backgroundColor: Colors.green),
          );
          _cancelNestedReply();
          _fetchMessages();
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(res['message'] ?? '回复失败'), backgroundColor: Colors.red),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('回复失败: $e'), backgroundColor: Colors.red),
        );
      }
    } finally {
      if (mounted) setState(() => _nestedReplying = false);
    }
  }

  Future<void> _deleteMessage(int msgId) async {
    try {
      final res = await ApiConfig.delete('/api/feedback/$msgId');
      if (res['code'] == 200) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('已删除'), backgroundColor: Colors.green),
          );
          _fetchMessages();
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('删除失败: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }

  Future<void> _deleteReply(int replyId) async {
    try {
      final res = await ApiConfig.delete('/api/feedback/reply/$replyId');
      if (res['code'] == 200) {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('回复已删除'), backgroundColor: Colors.green),
          );
          _fetchMessages();
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('删除失败: $e'), backgroundColor: Colors.red),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('💬 留言板'),
        elevation: 0,
        actions: [
          IconButton(
            icon: const Icon(Icons.edit),
            tooltip: '发布留言',
            onPressed: () => setState(() => _showNewMessage = !_showNewMessage),
          ),
        ],
      ),
      body: Column(
        children: [
          // 发布留言输入框
          if (_showNewMessage)
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Theme.of(context).colorScheme.surfaceContainerHighest.withOpacity(0.3),
                border: Border(bottom: BorderSide(color: Colors.grey.shade200)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  TextField(
                    controller: _newContentController,
                    maxLines: 3,
                    maxLength: 2000,
                    decoration: const InputDecoration(
                      hintText: '写下你想说的话...',
                      border: OutlineInputBorder(),
                      contentPadding: EdgeInsets.all(12),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      TextButton(
                        onPressed: () {
                          _newContentController.clear();
                          setState(() => _showNewMessage = false);
                        },
                        child: const Text('取消'),
                      ),
                      const SizedBox(width: 8),
                      FilledButton(
                        onPressed: _submitting ? null : _submitMessage,
                        child: _submitting
                            ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                            : const Text('发布'),
                      ),
                    ],
                  ),
                ],
              ),
            ),

          // 留言列表
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _messages.isEmpty
                    ? const Center(child: Text('暂无留言，快来发布第一条吧！', style: TextStyle(color: Colors.grey)))
                    : RefreshIndicator(
                        onRefresh: _fetchMessages,
                        child: ListView.builder(
                          padding: const EdgeInsets.all(12),
                          itemCount: _messages.length,
                          itemBuilder: (context, index) {
                            final msg = _messages[index];
                            return _buildMessageCard(msg);
                          },
                        ),
                      ),
          ),
        ],
      ),
    );
  }

  Widget _buildMessageCard(Map msg) {
    final msgId = msg['id'] as int;
    final replies = msg['replies'] as List<dynamic>? ?? [];
    final isPinned = msg['is_pinned'] == true;
    final msgAvatar = msg['avatar'] as String? ?? '';

    // 确保回复控制器存在
    _replyControllers.putIfAbsent(msgId, () => TextEditingController());

    return Card(
      margin: const EdgeInsets.only(bottom: 12),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(8),
        side: isPinned ? const BorderSide(color: Colors.amber, width: 1.5) : BorderSide.none,
      ),
      child: Container(
        decoration: isPinned
            ? BoxDecoration(
                borderRadius: BorderRadius.circular(8),
                gradient: const LinearGradient(
                  colors: [Color(0xFFFEF8E7), Color(0xFFFFF8E1)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
              )
            : null,
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // 留言头部
            Row(
              children: [
                CircleAvatar(
                  radius: 16,
                  backgroundColor: Colors.blue.shade400,
                  backgroundImage: msgAvatar.isNotEmpty ? NetworkImage(msgAvatar) : null,
                  child: msgAvatar.isEmpty
                      ? Text(
                          (msg['nickname'] as String? ?? '?').characters.first,
                          style: const TextStyle(color: Colors.white, fontSize: 14, fontWeight: FontWeight.bold),
                        )
                      : null,
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          if (isPinned)
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 1),
                              margin: const EdgeInsets.only(right: 4),
                              decoration: BoxDecoration(
                                color: Colors.red.shade100,
                                borderRadius: BorderRadius.circular(4),
                              ),
                              child: Text('📌 置顶', style: TextStyle(fontSize: 10, color: Colors.red.shade700)),
                            ),
                          Text(
                            _maskPhone(msg['nickname'] as String? ?? '未知用户'),
                            style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14),
                          ),
                        ],
                      ),
                      Text(
                        _formatTime(msg['created_at'] as String?),
                        style: TextStyle(fontSize: 11, color: Colors.grey.shade500),
                      ),
                    ],
                  ),
                ),
              ],
            ),

            // 留言内容
            Padding(
              padding: const EdgeInsets.only(left: 40, top: 8, bottom: 8),
              child: Text(
                msg['content'] as String? ?? '',
                style: const TextStyle(fontSize: 15, height: 1.5),
              ),
            ),

            // 回复列表
            if (replies.isNotEmpty)
              Container(
                margin: const EdgeInsets.only(left: 40, bottom: 8),
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: Colors.grey.shade100,
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: replies.map<Widget>((reply) {
                    final replyMap = reply as Map;
                    final replyId = replyMap['id'] as int;
                    final hasParent = replyMap['parent_nickname'] != null && (replyMap['parent_nickname'] as String).isNotEmpty;
                    final replyAvatar = replyMap['avatar'] as String? ?? '';
                    return Padding(
                      padding: const EdgeInsets.symmetric(vertical: 2),
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // 回复者头像
                          Padding(
                            padding: const EdgeInsets.only(top: 2, right: 4),
                            child: CircleAvatar(
                              radius: 10,
                              backgroundColor: Colors.blue.shade300,
                              backgroundImage: replyAvatar.isNotEmpty ? NetworkImage(replyAvatar) : null,
                              child: replyAvatar.isEmpty
                                  ? Text(
                                      (replyMap['nickname'] as String? ?? '?').characters.first,
                                      style: const TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.bold),
                                    )
                                  : null,
                            ),
                          ),
                          Expanded(
                            child: RichText(
                              text: TextSpan(
                                style: const TextStyle(fontSize: 14, color: Colors.black87, height: 1.4),
                                children: [
                                  TextSpan(
                                    text: _maskPhone(replyMap['nickname'] as String? ?? '未知用户'),
                                    style: const TextStyle(fontWeight: FontWeight.w600, color: Color(0xFF409EFF)),
                                  ),
                                  if (hasParent)
                                    TextSpan(
                                      text: ' 回复 ',
                                      style: TextStyle(color: Colors.grey.shade500, fontSize: 12),
                                    ),
                                  if (hasParent)
                                    TextSpan(
                                      text: '@${replyMap['parent_nickname']}',
                                      style: const TextStyle(fontWeight: FontWeight.w500, color: Color(0xFFE6A23C)),
                                    ),
                                  const TextSpan(text: '：'),
                                  TextSpan(text: replyMap['content'] as String? ?? ''),
                                ],
                              ),
                            ),
                          ),
                          Column(
                            children: [
                              Text(
                                _formatTime(replyMap['created_at'] as String?),
                                style: TextStyle(fontSize: 10, color: Colors.grey.shade400),
                              ),
                              const SizedBox(height: 2),
                              Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  GestureDetector(
                                    onTap: () => _startNestedReply(msgId, replyMap),
                                    child: Text('回复', style: TextStyle(fontSize: 11, color: Colors.blue.shade400)),
                                  ),
                                  const SizedBox(width: 8),
                                  GestureDetector(
                                    onTap: () => _confirmDeleteReply(replyId),
                                    child: Text('删除', style: TextStyle(fontSize: 11, color: Colors.red.shade400)),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ),
                    );
                  }).toList(),
                ),
              ),

            // 主回复输入框
            Padding(
              padding: const EdgeInsets.only(left: 40),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _replyControllers[msgId],
                      decoration: const InputDecoration(
                        hintText: '输入回复...',
                        isDense: true,
                        contentPadding: EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                        border: OutlineInputBorder(),
                      ),
                      style: const TextStyle(fontSize: 13),
                      onSubmitted: (_) => _replyToMessage(msgId),
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    height: 36,
                    child: FilledButton(
                      onPressed: _replyingMap[msgId] == true ? null : () => _replyToMessage(msgId),
                      child: _replyingMap[msgId] == true
                          ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                          : const Text('回复', style: TextStyle(fontSize: 13)),
                    ),
                  ),
                ],
              ),
            ),

            // 嵌套回复输入框
            if (_nestedReplyFeedbackId == msgId)
              Padding(
                padding: const EdgeInsets.only(left: 40, top: 8),
                child: Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _nestedReplyController,
                        decoration: InputDecoration(
                          hintText: '回复 @$_nestedReplyNickname...',
                          isDense: true,
                          contentPadding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
                          border: const OutlineInputBorder(),
                        ),
                        style: const TextStyle(fontSize: 13),
                      ),
                    ),
                    const SizedBox(width: 4),
                    SizedBox(
                      height: 36,
                      child: TextButton(
                        onPressed: _cancelNestedReply,
                        child: const Text('取消', style: TextStyle(fontSize: 12)),
                      ),
                    ),
                    const SizedBox(width: 4),
                    SizedBox(
                      height: 36,
                      child: FilledButton(
                        onPressed: _nestedReplying ? null : () => _submitNestedReply(msgId),
                        child: _nestedReplying
                            ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                            : const Text('回复', style: TextStyle(fontSize: 12)),
                      ),
                    ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }

  void _confirmDeleteMessage(int msgId) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('确认删除'),
        content: const Text('确定删除这条留言？'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('取消')),
          FilledButton(
            onPressed: () {
              Navigator.pop(ctx);
              _deleteMessage(msgId);
            },
            style: FilledButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('删除'),
          ),
        ],
      ),
    );
  }

  void _confirmDeleteReply(int replyId) {
    showDialog(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('确认删除'),
        content: const Text('确定删除这条回复？'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('取消')),
          FilledButton(
            onPressed: () {
              Navigator.pop(ctx);
              _deleteReply(replyId);
            },
            style: FilledButton.styleFrom(backgroundColor: Colors.red),
            child: const Text('删除'),
          ),
        ],
      ),
    );
  }
}
