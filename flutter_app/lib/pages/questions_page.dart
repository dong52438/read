import 'package:flutter/material.dart';
import 'dart:convert';
import 'dart:math' as math;
import '../services/api_config.dart';

class QuestionsPage extends StatefulWidget {
  final int moduleId;
  final String moduleName;

  const QuestionsPage({
    super.key,
    required this.moduleId,
    required this.moduleName,
  });

  @override
  State<QuestionsPage> createState() => _QuestionsPageState();
}

class _QuestionsPageState extends State<QuestionsPage> {
  List<dynamic> _questions = [];
  bool _loading = true;
  String? _error;
  int _currentIndex = 0;
  String? _selectedAnswer;
  bool _showAnswer = false;
  String? _filterType;
  bool _isFavorited = false;
  bool _submitting = false;

  // ===== 熟练度相关 =====
  String? _currentMastery; // 当前题目的熟练度评价
  bool _masterySaved = false; // 是否已保存熟练度

  // ===== 滑动手势状态 =====
  double _dragStartX = 0;
  double _dragStartY = 0;
  double _dragOffsetX = 0;
  double _dragOffsetY = 0;
  bool _isDragging = false;
  String _swipeDirection = ''; // 'left' | 'right' | 'up' | 'down' | ''
  static const double _swipeThreshold = 80;

  @override
  void initState() {
    super.initState();
    _fetchQuestions();
  }

  Future<void> _fetchQuestions() async {
    setState(() {
      _loading = true;
      _error = null;
      _currentIndex = 0;
      _selectedAnswer = null;
      _showAnswer = false;
      _currentMastery = null;
      _masterySaved = false;
    });
    try {
      final queryParams = <String, String>{'module_id': widget.moduleId.toString()};
      if (_filterType != null) {
        queryParams['type'] = _filterType!;
      }
      final res = await ApiConfig.get('/api/questions', queryParams: queryParams);
      if (res['code'] == 200) {
        setState(() {
          _questions = res['data'];
          _loading = false;
        });
        if (_questions.isNotEmpty) {
          _checkFavorite();
        }
      } else {
        setState(() {
          _error = '加载失败: ${res['message']}';
          _loading = false;
        });
      }
    } catch (e) {
      setState(() {
        _error = '网络错误: $e';
        _loading = false;
      });
    }
  }

  Future<void> _checkFavorite() async {
    if (_questions.isEmpty) return;
    final q = _questions[_currentIndex];
    try {
      final res = await ApiConfig.get('/api/favorites/check/${q['id']}');
      if (res['code'] == 200 && mounted) {
        setState(() => _isFavorited = res['data']['favorited'] == true);
      }
    } catch (_) {}
  }

  Future<void> _toggleFavorite() async {
    if (_questions.isEmpty) return;
    final q = _questions[_currentIndex];
    try {
      final res = await ApiConfig.post('/api/favorites/toggle', body: {'question_id': q['id']});
      if (res['code'] == 200 && mounted) {
        setState(() => _isFavorited = !_isFavorited);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(res['message'] ?? '操作成功')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('操作失败: $e'), backgroundColor: Colors.red[400]),
        );
      }
    }
  }

  /// 保存熟练度到后端
  Future<void> _saveMastery(String mastery) async {
    if (_questions.isEmpty) return;
    final q = _questions[_currentIndex];
    try {
      await ApiConfig.post('/api/mastery/save', body: {
        'question_id': q['id'],
        'mastery': mastery,
      });
      if (mounted) {
        setState(() {
          _currentMastery = mastery;
          _masterySaved = true;
        });
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('保存熟练度失败: $e'), backgroundColor: Colors.red[400]),
        );
      }
    }
  }

  /// 滑动评价或切换题目
  void _handleSwipeEnd() {
    final dx = _dragOffsetX;
    final dy = _dragOffsetY;
    final absDx = dx.abs();
    final absDy = dy.abs();

    final isSwipe = absDx > _swipeThreshold || absDy > _swipeThreshold;

    if (isSwipe) {
      if (absDx > absDy) {
        // 水平滑动
        if (_showAnswer || _masterySaved) {
          // 已显示答案或已评价 → 评价
          if (dx > 0) {
            _saveMastery('known');
          } else {
            _saveMastery('unfamiliar');
          }
        } else {
          // 答案未显示 → 切换题目
          if (dx > 0) {
            _goPrev();
          } else {
            _goNext();
          }
        }
      } else if (dy < 0) {
        // 上滑 → 模糊
        if (_showAnswer || _masterySaved) {
          _saveMastery('vague');
        }
      } else if (dy > 0) {
        // 下滑 → 跳过
        _skipQuestion();
      }
    }

    // 重置拖动状态
    setState(() {
      _isDragging = false;
      _dragOffsetX = 0;
      _dragOffsetY = 0;
      _swipeDirection = '';
    });
  }

  void _goNext() {
    if (_currentIndex < _questions.length - 1) {
      setState(() {
        _currentIndex++;
        _selectedAnswer = null;
        _showAnswer = false;
        _currentMastery = null;
        _masterySaved = false;
      });
      _checkFavorite();
    }
  }

  void _goPrev() {
    if (_currentIndex > 0) {
      setState(() {
        _currentIndex--;
        _selectedAnswer = null;
        _showAnswer = false;
        _currentMastery = null;
        _masterySaved = false;
      });
      _checkFavorite();
    }
  }

  void _skipQuestion() {
    _goNext();
  }

  Future<void> _submitAnswer() async {
    if (_selectedAnswer == null || _questions.isEmpty) return;
    setState(() => _submitting = true);
    try {
      final q = _questions[_currentIndex];
      final isCorrect = _selectedAnswer == q['answer'];
      await ApiConfig.post('/api/answers/submit', body: {
        'question_id': q['id'],
        'module_id': widget.moduleId,
        'selected_answer': _selectedAnswer,
        'is_correct': isCorrect,
      });
      setState(() => _showAnswer = true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('提交失败: $e'), backgroundColor: Colors.red[400]),
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  String _typeLabel(String type) {
    switch (type) {
      case 'choice': return '选择题';
      case 'judge': return '判断题';
      case 'essay': return '简答题';
      default: return type;
    }
  }

  Color _typeColor(String type) {
    switch (type) {
      case 'choice': return Colors.blue;
      case 'judge': return Colors.green;
      case 'essay': return Colors.orange;
      default: return Colors.grey;
    }
  }

  /// 获取卡片滑动变换
  Matrix4 _getCardTransform() {
    if (!_isDragging) return Matrix4.identity();
    final dx = _dragOffsetX;
    final dy = _dragOffsetY;
    final absDx = dx.abs();
    final absDy = dy.abs();

    if (absDx > absDy) {
      // 水平滑动：跟随手指 + 旋转
      final rotation = (dx / 300) * (math.pi / 12); // 最大旋转15度
      return Matrix4.identity()
        ..translate(dx, 0, 0)
        ..rotateZ(rotation);
    } else {
      // 垂直滑动：轻微水平偏移 + 垂直跟随
      return Matrix4.identity()
        ..translate(dx * 0.2, dy.clamp(-300, 0), 0);
    }
  }

  /// 获取卡片滑动时的阴影颜色
  Color? _getSwipeShadowColor() {
    if (!_isDragging) return null;
    switch (_swipeDirection) {
      case 'left': return Colors.orange.withOpacity(0.3);
      case 'right': return Colors.green.withOpacity(0.3);
      case 'up': return Colors.blue.withOpacity(0.3);
      default: return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.moduleName),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.filter_list),
            onSelected: (value) {
              setState(() {
                _filterType = value == 'all' ? null : value;
              });
              _fetchQuestions();
            },
            itemBuilder: (context) => [
              const PopupMenuItem(value: 'all', child: Text('全部题型')),
              const PopupMenuItem(value: 'choice', child: Text('选择题')),
              const PopupMenuItem(value: 'judge', child: Text('判断题')),
              const PopupMenuItem(value: 'essay', child: Text('简答题')),
            ],
          ),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (_error != null) {
      return Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(Icons.error_outline, size: 64, color: Colors.grey),
            const SizedBox(height: 16),
            Text(_error!, style: const TextStyle(color: Colors.grey)),
            const SizedBox(height: 16),
            ElevatedButton.icon(
              onPressed: _fetchQuestions,
              icon: const Icon(Icons.refresh),
              label: const Text('重试'),
            ),
          ],
        ),
      );
    }
    if (_questions.isEmpty) {
      return const Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.quiz_outlined, size: 64, color: Colors.grey),
            SizedBox(height: 16),
            Text('暂无题目', style: TextStyle(color: Colors.grey, fontSize: 16)),
          ],
        ),
      );
    }

    final question = _questions[_currentIndex];
    final type = question['type'] ?? 'choice';
    final options = question['options'];
    Map<String, dynamic>? optionsMap;
    if (options is String && options.isNotEmpty) {
      try {
        optionsMap = json.decode(options);
      } catch (_) {}
    } else if (options is Map) {
      optionsMap = Map<String, dynamic>.from(options);
    }

    return Column(
      children: [
        // 进度条
        Padding(
          padding: const EdgeInsets.all(16),
          child: Row(
            children: [
              Text(
                '第${_currentIndex + 1}题/共${_questions.length}题',
                style: const TextStyle(fontSize: 14, color: Colors.grey),
              ),
              const Spacer(),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                decoration: BoxDecoration(
                  color: _typeColor(type).withOpacity(0.1),
                  borderRadius: BorderRadius.circular(4),
                ),
                child: Text(
                  _typeLabel(type),
                  style: TextStyle(color: _typeColor(type), fontSize: 12),
                ),
              ),
              const SizedBox(width: 8),
              InkWell(
                onTap: _toggleFavorite,
                child: Icon(
                  _isFavorited ? Icons.star : Icons.star_border,
                  color: _isFavorited ? Colors.amber : Colors.grey,
                  size: 24,
                ),
              ),
            ],
          ),
        ),
        LinearProgressIndicator(
          value: (_currentIndex + 1) / _questions.length,
          backgroundColor: Colors.grey[200],
        ),

        // 卡片区域 - 支持滑动手势
        Expanded(
          child: GestureDetector(
            onTap: () {
              // 点击卡片切换答案显示
              if (!_isDragging) {
                setState(() {
                  _showAnswer = !_showAnswer;
                });
              }
            },
            onHorizontalDragStart: (details) {
              setState(() {
                _dragStartX = details.localPosition.dx;
                _dragStartY = details.localPosition.dy;
                _isDragging = true;
              });
            },
            onHorizontalDragUpdate: (details) {
              setState(() {
                _dragOffsetX = details.localPosition.dx - _dragStartX;
                _dragOffsetY = details.localPosition.dy - _dragStartY;
                final absDx = _dragOffsetX.abs();
                final absDy = _dragOffsetY.abs();
                if (absDx > 30 || absDy > 30) {
                  if (absDx > absDy) {
                    _swipeDirection = _dragOffsetX > 0 ? 'right' : 'left';
                  } else if (_dragOffsetY < 0) {
                    _swipeDirection = 'up';
                  } else {
                    _swipeDirection = 'down';
                  }
                } else {
                  _swipeDirection = '';
                }
              });
            },
            onHorizontalDragEnd: (details) {
              _handleSwipeEnd();
            },
            onVerticalDragStart: (details) {
              setState(() {
                _dragStartX = details.localPosition.dx;
                _dragStartY = details.localPosition.dy;
                _isDragging = true;
              });
            },
            onVerticalDragUpdate: (details) {
              setState(() {
                _dragOffsetX = details.localPosition.dx - _dragStartX;
                _dragOffsetY = details.localPosition.dy - _dragStartY;
                final absDx = _dragOffsetX.abs();
                final absDy = _dragOffsetY.abs();
                if (absDx > 30 || absDy > 30) {
                  if (absDx > absDy) {
                    _swipeDirection = _dragOffsetX > 0 ? 'right' : 'left';
                  } else if (_dragOffsetY < 0) {
                    _swipeDirection = 'up';
                  } else {
                    _swipeDirection = 'down';
                  }
                } else {
                  _swipeDirection = '';
                }
              });
            },
            onVerticalDragEnd: (details) {
              _handleSwipeEnd();
            },
            child: Stack(
              children: [
                // 滑动方向指示器
                if (_isDragging && _showAnswer) ...[
                  if (_swipeDirection == 'left')
                    Positioned(
                      left: 16,
                      top: 0,
                      bottom: 0,
                      child: Center(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: Colors.orange.withOpacity(0.9),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('△', style: TextStyle(fontSize: 28, color: Colors.white)),
                              Text('不熟', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                            ],
                          ),
                        ),
                      ),
                    ),
                  if (_swipeDirection == 'right')
                    Positioned(
                      right: 16,
                      top: 0,
                      bottom: 0,
                      child: Center(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: Colors.green.withOpacity(0.9),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('✓', style: TextStyle(fontSize: 28, color: Colors.white)),
                              Text('认识', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                            ],
                          ),
                        ),
                      ),
                    ),
                  if (_swipeDirection == 'up')
                    Positioned(
                      top: 16,
                      left: 0,
                      right: 0,
                      child: Center(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: Colors.blue.withOpacity(0.9),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('◐', style: TextStyle(fontSize: 28, color: Colors.white)),
                              Text('模糊', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                            ],
                          ),
                        ),
                      ),
                    ),
                  if (_swipeDirection == 'down')
                    Positioned(
                      bottom: 16,
                      left: 0,
                      right: 0,
                      child: Center(
                        child: Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                          decoration: BoxDecoration(
                            color: Colors.grey.withOpacity(0.9),
                            borderRadius: BorderRadius.circular(8),
                          ),
                          child: const Column(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text('⏭', style: TextStyle(fontSize: 28, color: Colors.white)),
                              Text('跳过', style: TextStyle(color: Colors.white, fontWeight: FontWeight.bold)),
                            ],
                          ),
                        ),
                      ),
                    ),
                ],

                // 题目卡片
                AnimatedContainer(
                  duration: _isDragging ? Duration.zero : const Duration(milliseconds: 300),
                  curve: Curves.easeOut,
                  transform: _getCardTransform(),
                  margin: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(16),
                    boxShadow: [
                      BoxShadow(
                        color: _getSwipeShadowColor() ?? Colors.black.withOpacity(0.06),
                        blurRadius: _isDragging ? 20 : 12,
                        offset: const Offset(0, 4),
                      ),
                    ],
                    border: Border.all(
                      color: _isDragging
                          ? (_swipeDirection == 'right'
                              ? Colors.green.withOpacity(0.3)
                              : _swipeDirection == 'left'
                                  ? Colors.orange.withOpacity(0.3)
                                  : _swipeDirection == 'up'
                                      ? Colors.blue.withOpacity(0.3)
                                      : Colors.grey.withOpacity(0.2))
                          : Colors.grey.withOpacity(0.2),
                    ),
                  ),
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        // 题目内容
                        Text(
                          '${_currentIndex + 1}、${question['content'] ?? ''}',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w500, height: 1.6),
                        ),
                        const SizedBox(height: 24),

                        // 选择题选项
                        if (type == 'choice' && optionsMap != null)
                          ...optionsMap.entries.map((entry) {
                            final isSelected = _selectedAnswer == entry.key;
                            final isCorrect = _showAnswer && question['answer'] == entry.key;
                            final isWrong = _showAnswer && isSelected && question['answer'] != entry.key;
                            return Card(
                              margin: const EdgeInsets.only(bottom: 8),
                              color: isCorrect
                                  ? Colors.green.withOpacity(0.1)
                                  : isWrong
                                      ? Colors.red.withOpacity(0.1)
                                      : null,
                              child: ListTile(
                                leading: CircleAvatar(
                                  backgroundColor: isSelected
                                      ? Theme.of(context).colorScheme.primary
                                      : Colors.grey[300],
                                  radius: 16,
                                  child: Text(
                                    entry.key,
                                    style: TextStyle(
                                      color: isSelected ? Colors.white : Colors.black87,
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ),
                                title: Text(entry.value),
                                trailing: isCorrect
                                    ? const Icon(Icons.check_circle, color: Colors.green)
                                    : isWrong
                                        ? const Icon(Icons.cancel, color: Colors.red)
                                        : null,
                                onTap: _showAnswer
                                    ? null
                                    : () {
                                        setState(() {
                                          _selectedAnswer = entry.key;
                                        });
                                      },
                              ),
                            );
                          }),

                        // 判断题
                        if (type == 'judge')
                          Row(
                            children: [
                              Expanded(
                                child: _buildJudgeOption('正确', Icons.check_circle),
                              ),
                              const SizedBox(width: 16),
                              Expanded(
                                child: _buildJudgeOption('错误', Icons.cancel),
                              ),
                            ],
                          ),

                        // 简答题
                        if (type == 'essay') ...[
                          TextField(
                            maxLines: 5,
                            decoration: const InputDecoration(
                              hintText: '请输入你的答案...',
                              border: OutlineInputBorder(),
                            ),
                            onChanged: (value) {
                              _selectedAnswer = value;
                            },
                          ),
                        ],

                        // 附件链接
                        if (question['file_path'] != null && question['file_path'].isNotEmpty)
                          Padding(
                            padding: const EdgeInsets.only(top: 16),
                            child: InkWell(
                              onTap: () {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(content: Text('附件功能：请在浏览器中打开链接')),
                                );
                              },
                              child: Row(
                                children: [
                                  const Icon(Icons.attach_file, color: Colors.blue),
                                  const SizedBox(width: 8),
                                  Text(
                                    '查看附件',
                                    style: TextStyle(color: Colors.blue[600]),
                                  ),
                                ],
                              ),
                            ),
                          ),

                        // 显示答案
                        if (_showAnswer) ...[
                          const SizedBox(height: 24),
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(16),
                            decoration: BoxDecoration(
                              color: Colors.amber.withOpacity(0.1),
                              borderRadius: BorderRadius.circular(8),
                              border: Border.all(color: Colors.amber.withOpacity(0.3)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Row(
                                  children: [
                                    Icon(Icons.lightbulb, color: Colors.amber),
                                    SizedBox(width: 8),
                                    Text(
                                      '标准答案',
                                      style: TextStyle(
                                        fontSize: 16,
                                        fontWeight: FontWeight.bold,
                                        color: Colors.amber,
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  question['answer'] ?? '',
                                  style: const TextStyle(fontSize: 16),
                                ),
                              ],
                            ),
                          ),
                        ],

                        // 已评价标记
                        if (_masterySaved && _currentMastery != null) ...[
                          const SizedBox(height: 16),
                          Center(
                            child: Container(
                              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
                              decoration: BoxDecoration(
                                color: _masteryColor(_currentMastery!).withOpacity(0.1),
                                borderRadius: BorderRadius.circular(20),
                                border: Border.all(color: _masteryColor(_currentMastery!).withOpacity(0.3)),
                              ),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    _masteryIcon(_currentMastery!),
                                    size: 18,
                                    color: _masteryColor(_currentMastery!),
                                  ),
                                  const SizedBox(width: 6),
                                  Text(
                                    _masteryLabel(_currentMastery!),
                                    style: TextStyle(
                                      color: _masteryColor(_currentMastery!),
                                      fontWeight: FontWeight.bold,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),

        // 底部操作区 - 提交/导航 + 熟练度评价
        _buildBottomBar(),
      ],
    );
  }

  Widget _buildBottomBar() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        boxShadow: [
          BoxShadow(
            color: Colors.grey.withOpacity(0.2),
            blurRadius: 8,
            offset: const Offset(0, -2),
          ),
        ],
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          // 熟练度评价栏（显示答案后显示）
          if (_showAnswer && !_masterySaved)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              decoration: BoxDecoration(
                color: Colors.grey[50],
                border: Border(top: BorderSide(color: Colors.grey[200]!)),
              ),
              child: Column(
                children: [
                  const Text(
                    '你对这道题的掌握程度？',
                    style: TextStyle(fontSize: 12, color: Colors.grey),
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      Expanded(
                        child: _buildMasteryBtn(
                          icon: Icons.cancel_outlined,
                          label: '不熟',
                          color: Colors.orange,
                          mastery: 'unfamiliar',
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _buildMasteryBtn(
                          icon: Icons.remove_circle_outline,
                          label: '模糊',
                          color: Colors.blue,
                          mastery: 'vague',
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: _buildMasteryBtn(
                          icon: Icons.check_circle_outline,
                          label: '认识',
                          color: Colors.green,
                          mastery: 'known',
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

          // 导航按钮
          Container(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                // 提交答案 / 隐藏答案
                Expanded(
                  child: _showAnswer
                      ? OutlinedButton.icon(
                          onPressed: () {
                            setState(() {
                              _showAnswer = false;
                            });
                          },
                          icon: const Icon(Icons.visibility_off, size: 18),
                          label: const Text('隐藏答案', style: TextStyle(fontSize: 13)),
                        )
                      : ElevatedButton.icon(
                          onPressed: _selectedAnswer == null ? null : (_submitting ? null : _submitAnswer),
                          icon: _submitting
                              ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                              : const Icon(Icons.check, size: 18),
                          label: Text(_submitting ? '提交中...' : '提交答案', style: const TextStyle(fontSize: 13)),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: Colors.green,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 12),
                          ),
                        ),
                ),
                const SizedBox(width: 12),
                // 上一题
                IconButton(
                  onPressed: _currentIndex > 0 ? _goPrev : null,
                  icon: const Icon(Icons.chevron_left),
                  iconSize: 32,
                  tooltip: '上一题',
                ),
                // 下一题
                IconButton(
                  onPressed: _currentIndex < _questions.length - 1 ? _goNext : null,
                  icon: const Icon(Icons.chevron_right),
                  iconSize: 32,
                  tooltip: '下一题',
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildMasteryBtn({
    required IconData icon,
    required String label,
    required Color color,
    required String mastery,
  }) {
    return GestureDetector(
      onTap: () => _saveMastery(mastery),
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
        decoration: BoxDecoration(
          color: color.withOpacity(0.1),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: color.withOpacity(0.3)),
        ),
        child: Column(
          children: [
            Icon(icon, color: color, size: 22),
            const SizedBox(height: 2),
            Text(
              label,
              style: TextStyle(
                color: color,
                fontSize: 12,
                fontWeight: FontWeight.bold,
              ),
            ),
          ],
        ),
      ),
    );
  }

  IconData _masteryIcon(String mastery) {
    switch (mastery) {
      case 'known': return Icons.check_circle;
      case 'vague': return Icons.remove_circle;
      case 'unfamiliar': return Icons.cancel;
      default: return Icons.help;
    }
  }

  Color _masteryColor(String mastery) {
    switch (mastery) {
      case 'known': return Colors.green;
      case 'vague': return Colors.blue;
      case 'unfamiliar': return Colors.orange;
      default: return Colors.grey;
    }
  }

  String _masteryLabel(String mastery) {
    switch (mastery) {
      case 'known': return '✓ 认识';
      case 'vague': return '◐ 模糊';
      case 'unfamiliar': return '△ 不熟';
      default: return mastery;
    }
  }

  Widget _buildJudgeOption(String label, IconData icon) {
    final isSelected = _selectedAnswer == label;
    final isCorrect = _showAnswer && _questions[_currentIndex]['answer'] == label;
    final isWrong = _showAnswer && isSelected && _questions[_currentIndex]['answer'] != label;
    return Card(
      color: isCorrect
          ? Colors.green.withOpacity(0.1)
          : isWrong
              ? Colors.red.withOpacity(0.1)
              : null,
      child: InkWell(
        onTap: _showAnswer
            ? null
            : () {
                setState(() {
                  _selectedAnswer = label;
                });
              },
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 16),
          child: Column(
            children: [
              Icon(
                icon,
                size: 48,
                color: isSelected
                    ? Theme.of(context).colorScheme.primary
                    : Colors.grey,
              ),
              const SizedBox(height: 8),
              Text(
                label,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                  color: isSelected
                      ? Theme.of(context).colorScheme.primary
                      : Colors.black87,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
