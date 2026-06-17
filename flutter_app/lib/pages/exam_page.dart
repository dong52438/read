import 'package:flutter/material.dart';
import 'dart:convert';
import '../services/api_config.dart';

class ExamPage extends StatefulWidget {
  const ExamPage({super.key});

  @override
  State<ExamPage> createState() => _ExamPageState();
}

class _ExamPageState extends State<ExamPage> {
  List<dynamic> _modules = [];
  List<dynamic> _history = [];
  bool _loading = true;
  String? _error;

  // 考试状态
  bool _inExam = false;
  List<dynamic> _questions = [];
  int _sessionId = 0;
  int _currentIndex = 0;
  Map<int, String> _answers = {};
  bool _submitting = false;

  @override
  void initState() {
    super.initState();
    _fetchData();
  }

  Future<void> _fetchData() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final modulesRes = await ApiConfig.get('/api/modules');
      final historyRes = await ApiConfig.get('/api/exam/history', queryParams: {'page': '1', 'page_size': '20'});
      if (modulesRes['code'] == 200 && historyRes['code'] == 200) {
        setState(() {
          _modules = modulesRes['data'];
          _history = historyRes['data']['sessions'] ?? [];
          _loading = false;
        });
      } else {
        setState(() {
          _error = '加载失败';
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

  Future<void> _startExam(int moduleId) async {
    try {
      final res = await ApiConfig.post('/api/exam/start', body: {
        'module_id': moduleId,
        'count': 10,
      });
      if (res['code'] == 200) {
        setState(() {
          _questions = res['data']['questions'];
          _sessionId = res['data']['session_id'];
          _currentIndex = 0;
          _answers = {};
          _inExam = true;
        });
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(res['message'] ?? '开始考试失败'), backgroundColor: Colors.red[400]),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('网络错误: $e'), backgroundColor: Colors.red[400]),
        );
      }
    }
  }

  Future<void> _submitExam() async {
    setState(() => _submitting = true);
    try {
      final answerList = _answers.entries.map((e) => {
        'question_id': e.key,
        'selected_answer': e.value,
      }).toList();

      final res = await ApiConfig.post('/api/exam/submit', body: {
        'session_id': _sessionId,
        'answers': answerList,
      });

      if (res['code'] == 200) {
        final data = res['data'];
        if (mounted) {
          showDialog(
            context: context,
            barrierDismissible: false,
            builder: (context) => AlertDialog(
              title: const Text('考试结果'),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text(
                    '${data['score']}分',
                    style: TextStyle(
                      fontSize: 48,
                      fontWeight: FontWeight.bold,
                      color: Theme.of(context).colorScheme.primary,
                    ),
                  ),
                  const SizedBox(height: 16),
                  Text('共 ${data['total']} 题，正确 ${data['correct']} 题，错误 ${data['wrong']} 题'),
                ],
              ),
              actions: [
                TextButton(
                  onPressed: () {
                    Navigator.of(context).pop();
                    setState(() {
                      _inExam = false;
                    });
                    _fetchData();
                  },
                  child: const Text('关闭'),
                ),
              ],
            ),
          );
        }
      } else {
        if (mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(res['message'] ?? '提交失败'), backgroundColor: Colors.red[400]),
          );
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('网络错误: $e'), backgroundColor: Colors.red[400]),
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

  String _scoreTag(int score) {
    if (score >= 80) return '优秀';
    if (score >= 60) return '及格';
    return '不及格';
  }

  Color _scoreColor(int score) {
    if (score >= 80) return Colors.green;
    if (score >= 60) return Colors.orange;
    return Colors.red;
  }

  @override
  Widget build(BuildContext context) {
    if (_inExam) {
      return _buildExamScreen();
    }
    return Scaffold(
      appBar: AppBar(
        title: const Text('考试模式'),
        actions: [
          IconButton(icon: const Icon(Icons.refresh), onPressed: _fetchData),
        ],
      ),
      body: _buildBody(),
    );
  }

  Widget _buildBody() {
    if (_loading) return const Center(child: CircularProgressIndicator());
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
              onPressed: _fetchData,
              icon: const Icon(Icons.refresh),
              label: const Text('重试'),
            ),
          ],
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _fetchData,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const Text('选择模块开始考试', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          ...(_modules as List).map((m) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(m['name'] ?? ''),
                  subtitle: Text(m['description'] ?? '', maxLines: 1, overflow: TextOverflow.ellipsis),
                  trailing: ElevatedButton(
                    onPressed: () => _startExam(m['id']),
                    child: const Text('开始'),
                  ),
                ),
              )),
          const SizedBox(height: 24),
          const Text('考试记录', style: TextStyle(fontSize: 18, fontWeight: FontWeight.bold)),
          const SizedBox(height: 12),
          if (_history.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: Text('暂无考试记录', style: TextStyle(color: Colors.grey))),
              ),
            )
          else
            ...(_history as List).map((s) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(s['module_name'] ?? ''),
                    subtitle: Text('${s['created_at'] ?? ''}'),
                    trailing: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      crossAxisAlignment: CrossAxisAlignment.end,
                      children: [
                        Text(
                          '${s['score'] ?? 0}分',
                          style: TextStyle(
                            fontWeight: FontWeight.bold,
                            color: _scoreColor(s['score'] ?? 0),
                          ),
                        ),
                        Text(
                          '${s['correct_count'] ?? 0}/${s['total_questions'] ?? 0}',
                          style: const TextStyle(fontSize: 12, color: Colors.grey),
                        ),
                      ],
                    ),
                  ),
                )),
        ],
      ),
    );
  }

  Widget _buildExamScreen() {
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

    return Scaffold(
      appBar: AppBar(
        title: Text('第${_currentIndex + 1}/${_questions.length}题'),
        leading: IconButton(
          icon: const Icon(Icons.close),
          onPressed: () => setState(() => _inExam = false),
        ),
      ),
      body: Column(
        children: [
          LinearProgressIndicator(
            value: (_currentIndex + 1) / _questions.length,
            backgroundColor: Colors.grey[200],
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${_currentIndex + 1}. ${question['content'] ?? ''}',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w500),
                        ),
                      ),
                      const SizedBox(width: 8),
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
                    ],
                  ),
                  const SizedBox(height: 24),

                  // 选择题
                  if (type == 'choice' && optionsMap != null)
                    ...optionsMap.entries.map((entry) {
                      final isSelected = _answers[question['id']] == entry.key;
                      return Card(
                        margin: const EdgeInsets.only(bottom: 8),
                        color: isSelected ? Theme.of(context).colorScheme.primary.withOpacity(0.1) : null,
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
                          onTap: () {
                            setState(() {
                              _answers[question['id']] = entry.key;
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
                          child: _buildJudgeOption('正确', Icons.check_circle, question['id']),
                        ),
                        const SizedBox(width: 16),
                        Expanded(
                          child: _buildJudgeOption('错误', Icons.cancel, question['id']),
                        ),
                      ],
                    ),

                  // 简答题
                  if (type == 'essay')
                    TextField(
                      maxLines: 5,
                      decoration: const InputDecoration(
                        hintText: '请输入你的答案...',
                        border: OutlineInputBorder(),
                      ),
                      onChanged: (value) {
                        _answers[question['id']] = value;
                      },
                    ),
                ],
              ),
            ),
          ),

          // 底部按钮
          Container(
            padding: const EdgeInsets.all(16),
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
            child: Row(
              children: [
                if (_currentIndex > 0)
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => setState(() => _currentIndex--),
                      child: const Text('上一题'),
                    ),
                  ),
                if (_currentIndex > 0) const SizedBox(width: 12),
                Expanded(
                  child: _currentIndex < _questions.length - 1
                      ? ElevatedButton(
                          onPressed: () => setState(() => _currentIndex++),
                          child: const Text('下一题'),
                        )
                      : ElevatedButton(
                          onPressed: _submitting ? null : _submitExam,
                          style: ElevatedButton.styleFrom(backgroundColor: Colors.green),
                          child: _submitting
                              ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                              : const Text('交卷'),
                        ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildJudgeOption(String label, IconData icon, int questionId) {
    final isSelected = _answers[questionId] == label;
    return Card(
      color: isSelected ? Theme.of(context).colorScheme.primary.withOpacity(0.1) : null,
      child: InkWell(
        onTap: () {
          setState(() {
            _answers[questionId] = label;
          });
        },
        borderRadius: BorderRadius.circular(8),
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 24, horizontal: 16),
          child: Column(
            children: [
              Icon(icon, size: 48, color: isSelected ? Theme.of(context).colorScheme.primary : Colors.grey),
              const SizedBox(height: 8),
              Text(
                label,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                  color: isSelected ? Theme.of(context).colorScheme.primary : Colors.black87,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
