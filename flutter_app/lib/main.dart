import 'package:flutter/material.dart';
import 'pages/login_page.dart';
import 'pages/home_page.dart';
import 'services/api_config.dart';

void main() {
  runApp(const ShuatiApp());
}

class ShuatiApp extends StatelessWidget {
  const ShuatiApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: '软测速刷',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        colorSchemeSeed: const Color(0xFF409EFF),
        useMaterial3: true,
        appBarTheme: const AppBarTheme(
          centerTitle: true,
          elevation: 0,
        ),
      ),
      home: const AuthGate(),
    );
  }
}

/// 根据登录状态决定进入登录页还是主页
class AuthGate extends StatefulWidget {
  const AuthGate({super.key});

  @override
  State<AuthGate> createState() => _AuthGateState();
}

class _AuthGateState extends State<AuthGate> {
  @override
  void initState() {
    super.initState();
    _checkAuth();
  }

  Future<void> _checkAuth() async {
    final token = ApiConfig.getToken();
    if (token != null) {
      // 验证token是否有效
      try {
        final res = await ApiConfig.get('/api/auth/profile');
        if (res['code'] == 200 && mounted) {
          Navigator.pushReplacement(
            context,
            MaterialPageRoute(builder: (context) => const HomePage()),
          );
          return;
        }
      } catch (_) {
        // token无效，留在登录页
      }
    }
    if (mounted) {
      Navigator.pushReplacement(
        context,
        MaterialPageRoute(builder: (context) => const LoginPage()),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(child: CircularProgressIndicator()),
    );
  }
}
