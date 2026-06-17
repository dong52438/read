require('dotenv').config({ path: __dirname + '/.env' });
const db = require('./database');

const questions = [
  {
    content: "Selenium是做什么用的，工作原理，怎么使用的？",
    answer: "Selenium是一个用于web端的自动化测试工具，可以在浏览器界面，模拟用户的鼠标键盘等操作，就像真实用户所做的一样，它有着开源，跨平台，支持多种浏览器，支持多种语言等特点。\n\nSelenium (webdriver)工作原理：\n在代码脚本中创建浏览器驱动对象，通过浏览器驱动对象，向浏览器发送指令请求，浏览器接受到指令后就可以对页面进行操作，之后将结果数据返回给浏览器驱动对象，然后浏览器驱动对象再将信息返回到代码脚本。\n发送操作：代码脚本 -> 浏览器驱动 -> 浏览器执行\n返回操作：浏览器返回 -> 浏览器驱动 -> 代码脚本\n\nSelenium具体使用步骤：\n1. 先创建浏览器驱动对象\n2. 用这个驱动对象调用get函数，传入要打开的网址\n3. 再用这个驱动对象调用find_element函数对要操作的元素进行定位，定位得到元素对象之后，再调用元素对象的相关的操作函数，比如按钮点击click，还有发送文本send_keys等函数，完成对浏览器的操作，中间步骤可以用time.sleep(时间)，加入操作后等待时间\n4. 操作完成后，调用quit函数退出浏览器驱动\n\n经常使用的函数：\n- 浏览器相关：get()打开一个网页、close()关闭窗口、quit()退出浏览器、find_element(By.xxx,'')元素定位、switch_to.frame() frame跳转、switch_to.window() window跳转\n- 元素相关：click() 元素点击、send_keys() 输入键盘信息、clear() 清除显示内容"
  },
  {
    content: "UI(web)自动化测试是怎么做的？",
    answer: "首先我们做自动化的可行性分析，找出适合做UI自动化的部分。一般的话，UI自动化大概能覆盖30%左右的功能测试用例，是把一些适合做自动化的测试都转化为UI自动化测试，比如：功能界面相对稳定的，需求不会频繁变动的，有大量的回归测试任务的等。\n\n然后我们是用python+selenium+pytest框架来写UI自动化脚本的，做的是：登录--搜索商品--选择商品--添加购物车--提交订单等一些流程。\n\n具体流程：\n1. 先搭建测试环境，把需要用的一些库安装好\n2. 搭建pytest框架，配置pytest.ini文件，定义ui_case、pages、results、utils等目录\n3. 准备测试数据，使用数据驱动(ddt)方式进行使用\n4. 选择使用页面对象(po)模式作为代码的设计模式\n5. 创建测试文件，测试类，测试方法\n6. 编写测试方法，加上assert断言\n7. 用allure库生成自动化测试报告"
  },
  {
    content: "元素定位的方式有哪些？你常用的元素定位方式是哪些？",
    answer: "元素定位主要有8种定位方式：id、name、class_name、tag_name、link_text、partial_link_text、xpath、css。\n\n我一般常用就是：id、xpath、css。\nID理论上唯一；xpath功能最强大，支持向上查找、文本查找、复杂逻辑；CSS做不到的，XPath都能做。"
  },
  {
    content: "验证码处理方式有哪些？",
    answer: "1. 去掉验证码：由开发操作，用在测试环境；\n2. 设置万能验证码：由开发操作，一般也只使用在测试环境；\n3. 验证码识别技术：由于技术难度高，识别率很难达到100%，一般不建议使用，python+openCV；\n4. 记录COOKIE：通过记录cookie来跳过登陆的操作。"
  },
  {
    content: "xpath跟css那个效率高？为什么？",
    answer: "CSS的效率高，CSS的速度比xpath快。\n原因：\n1. CSS是浏览器原生支持，浏览器本身就是用CSS渲染页面的，内置了超级优化的CSS匹配引擎；\n2. XPath需要额外解析，XPath不是浏览器原生定位标准，需要工具层（如Selenium）翻译 + 遍历DOM，多一层开销。"
  },
  {
    content: "对于元素定位不到，你有没有遇见过，你是怎么解决的？",
    answer: "1. 页面忘记最大化了，在浏览器启动时让浏览器最大化，添加driver.maximize_window()；\n2. 在selenium语句中执行js的方法，去修改元素可见；\n3. 开发使用了动态id，解决方法：使用该元素的其他属性进行定位；使用Xpath或者css的层级来进行定位；\n4. 在代码中使用显示等待。"
  },
  {
    content: "定位不到元素，你碰到过哪些，怎么解决？",
    answer: "1. 页面加载完成，但是元素延时加载，使用元素等待来处理（显示等待WebDriverWait、隐式等待implicitly_wait、强制等待time.sleep）；\n2. 窗口大小问题，先将窗口最大化driver.maximize_window()；\n3. 内嵌frame网页的问题，需要使用switch_to.frame跳转处理；\n4. 多窗口问题，使用switch_to.window的方式来进行处理；\n5. 动态id的问题：使用元素其他固定属性定位、根据父节点/子节点/兄弟节点定位、用xpath绝对路径定位、用xpath部分属性值定位（contains、starts-with、end-with）；\n6. 页面元素需要下拉到显示区域才会显示，调用execute_script()滚动到元素显示区域；\n7. 元素是隐藏不可见的，通过js语句修改display的值为block。"
  },
  {
    content: "对于不可见的元素，你如何定位，如何处理？",
    answer: "不可见的隐藏元素是可以正常定位的，只是不能操作。如果想对其进行操作，我们可以通过js修改display的值，来实现修改元素的属性。\n\n先写出通过修改display值为'block'的js语句：\njs = 'document.getElementById(\"user\").style.display=\"block\";'\n然后把js语句放入selenium里的execute_script()语句进行执行：\ndriver.execute_script(js)"
  },
  {
    content: "xpath定位方法（定位策略），css定位方法（定位策略）分别有哪些？",
    answer: "xpath定位方法（定位策略）：路径定位、属性定位、属性和逻辑结合定位、属性和层级结合定位。\n\ncss定位方法（定位策略）：id选择器定位、class选择器定位、元素选择器定位、属性选择器定位、层级选择器定位。"
  },
  {
    content: "如何去定位内嵌frame内的元素？（定位时遇到frame框架如何处理？）",
    answer: "1. 定位元素时，如果遇到在内嵌frame的元素，需要先用switch_to.frame函数跳转进内嵌frame，才能对里面的元素进行定位等操作，如果有多层内嵌，需要一层一层进入。\n如果有内嵌有id或name值，可以通过函数switch_to.frame('id值或name')；\n如果内嵌没有id或name值，需要先定位到内嵌frame元素，再通过函数switch_to.frame(frame元素)进入。\n2. 退出内嵌frame是通过switch_to.default_content的函数退出，如果是一层层退出内嵌frame则调用switch_to.parent_frame。"
  },
  {
    content: "如何在不同的网页窗口之间切换？（如何处理多窗口定位问题）",
    answer: "先获取窗口对象：handles = driver.window_handles\n再调用switch_to.window函数，传入窗口对象进行跳转：driver.switch_to.window(handles[1])\n多个窗口的索引：第一个索引为0，第二个索引为1，第三个索引为2，以此类推。"
  },
  {
    content: "如何去操作滚动条？（滚动条怎么处理？）",
    answer: "一般当我们页面上的元素超过一屏后，想操作屏幕下方的元素，是不能直接操作的，会报元素不可见异常。这时候需要借助滚动条来拖动屏幕，使被操作的元素显示在当前的屏幕上。\n\n1. selenium提供了一个操作js的方法:execute_script()，可以直接执行js的滚动语句进行操作。\n滚动到指定位置：window.scrollTo(0,500)\n\n2. 还可以让滚动条自动滚动到元素所在位置：\nele = driver.find_element(By.ID,\"user\")\ndriver.execute_script(\"arguments[0].scrollIntoView();\", ele)"
  },
  {
    content: "元素等待方式有哪几种？怎么使用的？",
    answer: "元素等待方式有三种：显示等待、隐式等待、强制等待。\n\n使用：\n- 显示等待：每次元素定位时都需要调用显示等待的函数WebDriverWait(driver,时间,间隔)\n- 隐式等待：隐式等待只需要调用一次隐式等待的函数，对所有的元素定位都有效implicitly_wait(时间)\n- 强制等待：需要时调用time.sleep(时间)，可以让程序暂停一段时间后再执行"
  },
  {
    content: "显示等待与隐式等待的区别是什么？",
    answer: "1. 作用域不一样，隐式等待对所有元素定位方法有效，只需要定义一次，显示等待只针对单个元素；\n2. 抛出异常不一样，定位不到元素时，隐式等待抛出找不到元素异常NoSuchElementException，显示等待抛出超时异常TimeOutException；\n3. 显示等待效率更高，工作中一般使用显示等待。显示等待不需要等待整个页面加载完成之后才去查找，而隐式等待需整个页面加载完成。\n\n补充：强制等待对页面元素无效，只针对我们的脚本，让脚本暂停，不针对页面的元素。"
  },
  {
    content: "如何处理下拉菜单？",
    answer: "1. 当下拉框元素是select标签，我们就用select对象来处理：\n首先定位下拉框生成元素对象，通过元素对象生成select对象：select = Select(element)\n通过索引index或者文本text函数选中下拉框：\nselect.select_by_index(index)\nselect.select_by_value(value)\nselect.select_by_visible_text(text)\n\n2. 当下拉框元素不是select标签，我们就可以通过ActionChains类，用鼠标点击或键盘操作。"
  },
  {
    content: "如何处理弹出框？",
    answer: "先使用switch_to.alert方法跳转到alert弹出框，然后通过accept方法点击确定按钮，通过dismiss方法点击取消按钮，text方法获取弹出窗口的文本。"
  },
  {
    content: "如何去模拟键盘与鼠标的操作？",
    answer: "模拟键盘：\n1. 导入Keys类：从selenium包导入Keys类\n2. 通过send_keys()方法可以来模拟键盘输入操作\n比如：常用的有：回车键Keys.ENTER、空格键Keys.SPACE、退格键Keys.BACKSPACE\n组合键有：复制传入两个参数Keys.CONTROL和'c'，粘贴传入两个参数Keys.CONTROL和'v'\n\n模拟鼠标：\n第一步：导入操作鼠标的类ActionChains，从selenium包导入ActionChains类\n第二步：创建操作鼠标的对象：action = ActionChains(driver)\n第三步：调用鼠标事件方法，点击、右击等操作click()、context_click()\n第四步：调用执行方法action.perform()"
  },
  {
    content: "对pytest框架了解多少？pytest都有哪些功能？",
    answer: "pytest是基于unittest开发的测试框架，使用起来更简单、效率更高，还有很多强大的插件库。\n\n常用的功能有：日志的输出，重复执行，失败重跑的次数，生成测试报告等。\n重复执行用repeat库，失败重跑用rerunfailures库，生成测试报告用allure-pytest库。\n\npytest命名规则：\n1. 测试文件名必须以test_开头\n2. 测试类名必须以Test开头\n3. 测试方法名必须以test开头\n\n运行方式：主函数模式pytest.main(参数)、命令行模式pytest -vs\n\n使用装饰器：\n- @pytest.mark.skip：直接跳过\n- @pytest.mark.skipif：条件跳过\n- @pytest.mark.parametrize：参数化\n- @pytest.mark.run(order=数字)：改变执行顺序\n\n类夹具：setup_class/teardown_class、setup_method/teardown_method等"
  },
  {
    content: "UI(web)自动化中，你是怎么做断言的？",
    answer: "断言主要根据：\n1. 页面跳转是否正确，判断当前页面的网址url，标题title：\nassert driver.current_url == 预期要打开的网址\nassert driver.title == 预期显示的title\n\n2. 页面数据是否正确，判断页面上的文字信息：\nassert 预期显示的文字 in driver.page_source\nassert ele.text == 预期显示的文字"
  },
  {
    content: "UI(web)自动化中，怎么生成测试报告的？",
    answer: "用allure库去生成的。\n\n安装allure-pytest库，配置allure文件目录到环境变量中。\n先调用代码，生成json格式的文件：\npytest.main([\"--alluredir=./allure_result\", \"--clean-alluredir\"])\n然后调用代码，根据json格式的文件生成html文件：\nos.system(\"allure generate ./allure_result -o ./allure_report --clean\")\n\n配置步骤：\n1. 安装java环境\n2. 安装allure-pytest库\n3. 配置allure文件目录到环境变量中\n4. 在项目中执行生成allure报告的代码"
  },
  {
    content: "对于生成的自动化测试报告如何分析？",
    answer: "1. 查看通过率，主看总共执行了多少用例，通过了多少，失败了多少，错误了多少；\n2. 定位错误，对于错误的用例，基本都是脚本问题，查看报告中的日志详细信息，看具体哪个位置出错了，针对性去进行调试，修改；\n3. 确定错误，提交Bug，对于失败的用例，也是首先看报告中的日志，一般首先怀疑自己的脚本，先确定脚本是否有问题，如果脚本没有问题，那可以确定就是Bug了，提Bug即可。"
  },
  {
    content: "什么是po模式？能解决什么问题？",
    answer: "po全称为page object模式，是selenium中的一种测试设计模式，主要是将一个页面定位元素的功能，设计为一个页面类，以后再进行元素定位，我们就可以通过页面类来获取元素定位。\n\n好处是，当页面元素变化时，只需修改页面类中的元素定位的代码，不需要在别的地方多处修改。\n\n能解决的问题：提高代码的复用性，便于维护。"
  },
  {
    content: "数据驱动(ddt)有没有了解过，怎么做的？",
    answer: "ddt全称Data-Driven Tests，数据驱动就是把用例数据与脚本代码进行分离，把用例数据独立出来，存到excel表中，这样做的好处就是方便维护管理，如果后期数据有变动，只需要改excel表的数据就可以，脚本不用再修改。\n\n使用：把测试数据写入到excel表里，使用xlrd库，用封装好的读取excel表的函数来进行读取，然后把读的数据通过pytest的参数化装饰器传入测试方法中进行使用。"
  },
  {
    content: "UI(web)自动化测试过程中遇到的异常有哪些？",
    answer: "没有找到元素异常NoSuchElementException；相应超时异常TimeOutException；元素不可见异常ElementNotVisibleException；没有Frame异常NoSuchFrameException；没有该属性异常NoSuchAttributeException。"
  },
  {
    content: "元素的状态都有哪些？怎么判断元素状态？",
    answer: "状态有：是否可见、是否可用、是否被选中。\n\n判断状态：\n- 判断元素是否可见：is_displayed()\n- 判断元素是否可用：is_enabled()\n- 判断复选框或者单选框是否被选中：is_selected()"
  },
  {
    content: "UI(web)自动化中是如何上传文件的？",
    answer: "网页上传文件，会打开系统窗口，这个窗口不属于网页，所以我们不能用selenium处理，这个时候我们要用第三方库来进行操作。\n\n方法一：使用pywinauto库上传文件：\nfrom pywinauto.keyboard import send_keys\nsend_keys(r'D:\\file.txt')\nsend_keys('{ENTER}')\n\n方法二：使用pyautogui库上传文件：\nimport pyautogui\nimport pyperclip\npyperclip.copy(r'D:\\file.txt')\npyautogui.hotkey('ctrl', 'v')\npyautogui.press('enter')\n\n方法三：先定位到文件上传的元素，然后直接使用send_keys方法发送将要上传文件的完整路径。"
  },
  {
    content: "UI(web)自动化用过哪些库？",
    answer: "selenium库：可以在浏览器界面，模拟用户的鼠标键盘等操作；\npytest库：自动化测试框架库；\nallure-pytest库：用来生成自动化测试报告；\nxlrd库：主要用来读取excel表格数据的；\npymysql库：主要就是用来读取数据库，操作数据库的；\ntime库：时间操作库；\nre库：正则表达式库，用来查找和提取字符串；\npyautogui库：实现鼠标键盘在win系统下的自动化的一些操作，支持基于图形定位；\npywinauto库：实现鼠标键盘在win系统下的自动化的一些操作，支持基于图形定位和控件定位。"
  },
  {
    content: "你们做UI(web)自动化测试用例大概是多少？",
    answer: "具体做的自动化测试用例的数量，是根据项目的所有的测试用例的数量来做的，我把P0级的所有测试用例做了UI自动化，并且把P1级中核心的一些测试用例做了UI自动化，大概能覆盖30%-40%左右。这个项目一个月一个迭代，其实也是逐步趋于稳定，除了每个月上一些新的功能和一些只是优化的功能，其余剩下比较稳定和重要的功能，都做了UI自动化。"
  },
  {
    content: "如何缩短UI(web)自动化测试用例执行时间？(如何优化UI(web)自动化代码？)",
    answer: "1. 减少等待时间：多使用显示等待、隐式等待，少使用强制等待，并设置合理的等待时间。\n2. 并行执行：通过将测试用例分成多个小组，用多线程并行运行它们。\n3. 消除不必要的测试步骤和数据：确保仅执行必要的测试步骤和数据。\n4. 使用可靠的定位方式：尽量使用速度快且准确的定位方式，例如ID和CSS选择器。"
  },
  {
    content: "你觉得做UI(web)自动化时最困难的是什么地方？",
    answer: "1. 稳定性：由于浏览器环境和页面元素的变化，使得每次运行相同的测试用例时，都可能会得到不同的结果。\n解决方案：使用ID或CSS选择器等静态元素来定位，添加适当的等待时间和重试机制。\n\n2. 可维护性：由于Web应用程序在不断变化，测试代码必须随之更新。\n解决方案：使用Page Object模式或其他设计模式，编写有意义的测试名称，添加必要的注释。\n\n3. 兼容性：不同的浏览器和设备在渲染页面时可能存在差异。\n解决方案：使用跨浏览器测试工具（如Selenium Grid）在多个浏览器和设备上并行执行自动化测试。"
  },
  {
    content: "自动化代码文件目录配置，项目结构怎么设计？",
    answer: "UI自动化用例放在ui_case，接口自动化用例放在inter_case；\npages：存放封装一些基础功能的方法；\nresults：存放测试报告；\npytest.ini文件在项目根目录，可以配置运行规则和执行路径；\n测试数据放在excel表格中；\n\n简单版本：\ncases：存放自动化测试用例脚本；\ncommon：存放框架基础功能方法；\nconfig：存放配置文件；\nutils：存放工具类；\ndriver：存放浏览器webdriver驱动；\npages：存放web页面元素对象；\nbase：存放基础方法封装；\nresults：存放脚本日志及报告。"
  },
  {
    content: "持续集成有用过吗？是怎么用的？",
    answer: "概念：每次代码改变都会通过自动化的构建来执行代码进行测试，从而尽快地发现错误。\n\n我们是用Jenkins + python + gitee来做持续集成的。\n\n大致流程：把Jenkins部署到服务器上，在Jenkins上配置代码的gitee仓库地址，还有构建过程，要运行自动化测试脚本等。当gitee仓库中的代码改变时，Jenkins从gitee仓库中更新代码进行构建，执行配置的自动化测试脚本，生成测试结果，还可以设置生成allure测试报告和发送执行的结果到设置好的邮箱中。\n\n持续集成的优点：降低风险；对系统健康持续检查；减少重复性工作；持续交付可供使用的版本。"
  },
  {
    content: "UI自动化怎么读取excel表格里面的操作步骤？",
    answer: "第一步：导入openpyxl库，import openpyxl\n第二步：创建文件对象：book = openpyxl.load_workbook(文件路径)\n第三步：根据文件对象获取表对象：table = book[\"Sheet1\"]\n第四步：创建一个步骤的列表\n第五步：读取数据（假设第一行为标题）：\nfor row in sheet.iter_rows(min_row=2, values_only=True):\n    step = {\"步骤编号\": row[0], \"操作\": row[1], \"元素定位\": row[2], \"输入值\": row[3]}\n    steps.append(step)\n第六步：关闭Excel\n\nExcel表格格式：\n步骤编号 | 操作 | 元素定位 | 输入值\n1 | 点击 | //button[@id='login'] | None\n2 | 输入 | //input[@name='username'] | test_user"
  },
  {
    content: "UI自动化中怎么提取token，并用到之后的请求里面去？",
    answer: "方法一：从cookies中获取token值，通过driver.get_cookies()，然后判断cookie[\"name\"]==token的key即可，如果存在就用cookie[\"value\"]来提取。\n\n方法二：如果Token存储在浏览器LocalStorage，可以用JavaScript读取：\ndriver.execute_script(\"return localStorage.getItem('auth_token');\")\n\n方法三：如果前端把token存在SessionStorage，也需要执行js来读取：\ndriver.execute_script(\"return sessionStorage.getItem('auth_token');\")"
  }
];

async function importQuestions() {
  try {
    // 查找或创建 Selenium 模块
    let [modules] = await db.query("SELECT id FROM modules WHERE name = 'Selenium自动化测试' AND user_id IS NULL");
    let moduleId;
    
    if (modules.length === 0) {
      const [result] = await db.query(
        "INSERT INTO modules (name, description, user_id) VALUES (?, ?, NULL)",
        ['Selenium自动化测试', 'Selenium Web UI自动化测试相关题目，涵盖元素定位、pytest框架、PO模式、数据驱动等']
      );
      moduleId = result.insertId;
      console.log('创建模块：Selenium自动化测试，ID:', moduleId);
    } else {
      moduleId = modules[0].id;
      console.log('使用已有模块：Selenium自动化测试，ID:', moduleId);
    }

    // 批量插入题目
    let count = 0;
    for (const q of questions) {
      // 检查是否已存在
      const [existing] = await db.query(
        "SELECT id FROM questions WHERE content = ? AND module_id = ?",
        [q.content, moduleId]
      );
      if (existing.length > 0) {
        console.log(`跳过已存在题目: ${q.content.substring(0, 30)}...`);
        continue;
      }

      await db.query(
        "INSERT INTO questions (module_id, type, content, options, answer, created_by, user_id) VALUES (?, ?, ?, ?, ?, ?, NULL)",
        [moduleId, 'essay', q.content, null, q.answer, 1]
      );
      count++;
    }

    console.log(`\n成功导入 ${count} 道 Selenium 题目到模块「Selenium自动化测试」`);
    process.exit(0);
  } catch (err) {
    console.error('导入失败:', err.message);
    process.exit(1);
  }
}

importQuestions();
