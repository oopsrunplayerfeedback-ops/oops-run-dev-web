/* OOPS! RUN web boot helper.
 * Loaded right after Godot's index.js by BUILD_TOOLS/build_windows_web.py.
 * - Shows "downloaded / total MB" under the loading bar.
 * - Replaces Godot's technical English error box with a short, localized
 *   explanation, a Reload button and the original message folded away.
 * It never changes how the engine starts; if anything here fails, the stock
 * Godot behaviour remains.
 */
(function () {
	'use strict';

	const TEXT = {
		vi: {
			loading: 'Đang tải game…',
			progress: 'Đang tải {done} / {total} MB ({pct}%)',
			slow: 'Lần đầu mở sẽ lâu hơn. Những lần sau trình duyệt dùng lại dữ liệu đã tải.',
			reload: 'Tải lại',
			details: 'Chi tiết kỹ thuật (gửi kèm khi báo lỗi)',
			webglTitle: 'Trình duyệt này chưa chạy được đồ họa 3D (WebGL 2)',
			webglSteps: [
				'Bật “Sử dụng tăng tốc phần cứng” trong cài đặt trình duyệt, rồi mở lại trình duyệt.',
				'Cập nhật Chrome, Edge, Firefox hoặc Safari (iOS 15 trở lên) lên bản mới nhất.',
				'Nếu vẫn không được, hãy thử trình duyệt khác hoặc thiết bị khác.',
			],
			networkTitle: 'Không tải được dữ liệu game',
			networkSteps: ['Kiểm tra kết nối mạng rồi bấm Tải lại.', 'Nếu đang dùng 4G yếu, hãy thử Wi-Fi.'],
			memoryTitle: 'Thiết bị không đủ bộ nhớ để mở game',
			memorySteps: ['Đóng bớt các tab và ứng dụng khác rồi bấm Tải lại.'],
			genericTitle: 'Game gặp lỗi khi khởi động',
			genericSteps: ['Bấm Tải lại. Nếu lỗi lặp lại, hãy gửi góp ý kèm phần chi tiết bên dưới.'],
		},
		en: {
			loading: 'Loading the game…',
			progress: 'Downloading {done} / {total} MB ({pct}%)',
			slow: 'The first visit takes longest. Next time your browser reuses the download.',
			reload: 'Reload',
			details: 'Technical details (include them when reporting a problem)',
			webglTitle: 'This browser can’t run 3D graphics (WebGL 2) yet',
			webglSteps: [
				'Turn on “Use hardware acceleration” in your browser settings, then restart the browser.',
				'Update Chrome, Edge, Firefox or Safari (iOS 15 or later) to the latest version.',
				'If it still fails, try another browser or device.',
			],
			networkTitle: 'The game data could not be downloaded',
			networkSteps: ['Check your connection and press Reload.', 'On a weak mobile signal, try Wi-Fi.'],
			memoryTitle: 'This device ran out of memory while opening the game',
			memorySteps: ['Close other tabs and apps, then press Reload.'],
			genericTitle: 'The game hit an error while starting',
			genericSteps: ['Press Reload. If it happens again, send feedback with the details below.'],
		},
		ko: {
			loading: '게임을 불러오는 중…',
			progress: '{done} / {total} MB 다운로드 중 ({pct}%)',
			slow: '처음 접속할 때 가장 오래 걸립니다. 다음부터는 브라우저가 받은 데이터를 다시 사용합니다.',
			reload: '새로고침',
			details: '기술 정보 (문제 신고 시 함께 보내 주세요)',
			webglTitle: '이 브라우저는 아직 3D 그래픽(WebGL 2)을 실행할 수 없습니다',
			webglSteps: [
				'브라우저 설정에서 “하드웨어 가속 사용”을 켜고 브라우저를 다시 시작하세요.',
				'Chrome, Edge, Firefox 또는 Safari(iOS 15 이상)를 최신 버전으로 업데이트하세요.',
				'그래도 안 되면 다른 브라우저나 기기에서 시도해 보세요.',
			],
			networkTitle: '게임 데이터를 내려받지 못했습니다',
			networkSteps: ['인터넷 연결을 확인한 뒤 새로고침을 누르세요.', '모바일 신호가 약하면 Wi-Fi를 사용해 보세요.'],
			memoryTitle: '게임을 여는 중 기기 메모리가 부족했습니다',
			memorySteps: ['다른 탭과 앱을 닫은 뒤 새로고침을 누르세요.'],
			genericTitle: '게임을 시작하는 중 오류가 발생했습니다',
			genericSteps: ['새로고침을 누르세요. 다시 발생하면 아래 정보를 첨부해 의견을 보내 주세요.'],
		},
		ja: {
			loading: 'ゲームを読み込み中…',
			progress: '{done} / {total} MB をダウンロード中（{pct}%）',
			slow: '初回はいちばん時間がかかります。次回からはブラウザが保存したデータを使います。',
			reload: '再読み込み',
			details: '技術情報（不具合の報告時に添えてください）',
			webglTitle: 'このブラウザではまだ 3D グラフィックス（WebGL 2）を実行できません',
			webglSteps: [
				'ブラウザの設定で「ハードウェア アクセラレーションを使用する」をオンにして、ブラウザを再起動してください。',
				'Chrome、Edge、Firefox、Safari（iOS 15 以降）を最新版に更新してください。',
				'それでも動かない場合は、別のブラウザや端末でお試しください。',
			],
			networkTitle: 'ゲームデータをダウンロードできませんでした',
			networkSteps: ['通信状態を確認して再読み込みを押してください。', 'モバイル回線が弱い場合は Wi-Fi をお試しください。'],
			memoryTitle: 'ゲームを開く途中で端末のメモリが不足しました',
			memorySteps: ['ほかのタブやアプリを閉じてから再読み込みを押してください。'],
			genericTitle: 'ゲームの起動中にエラーが発生しました',
			genericSteps: ['再読み込みを押してください。繰り返す場合は下の情報を添えてご意見をお送りください。'],
		},
		zh: {
			loading: '正在加载游戏…',
			progress: '正在下载 {done} / {total} MB（{pct}%）',
			slow: '首次打开最慢。之后浏览器会复用已下载的数据。',
			reload: '重新加载',
			details: '技术信息（反馈问题时请一并附上）',
			webglTitle: '此浏览器暂时无法运行 3D 图形（WebGL 2）',
			webglSteps: [
				'在浏览器设置中开启“使用硬件加速”，然后重新启动浏览器。',
				'将 Chrome、Edge、Firefox 或 Safari（iOS 15 及以上）更新到最新版本。',
				'如果仍然无法运行，请换一个浏览器或设备。',
			],
			networkTitle: '无法下载游戏数据',
			networkSteps: ['请检查网络连接后点击重新加载。', '移动网络信号较弱时，请尝试 Wi-Fi。'],
			memoryTitle: '打开游戏时设备内存不足',
			memorySteps: ['请关闭其他标签页和应用后点击重新加载。'],
			genericTitle: '游戏启动时出错',
			genericSteps: ['请点击重新加载。如果再次出现，请附上下方信息发送反馈。'],
		},
		es: {
			loading: 'Cargando el juego…',
			progress: 'Descargando {done} / {total} MB ({pct}%)',
			slow: 'La primera visita es la más lenta. La próxima vez el navegador reutiliza la descarga.',
			reload: 'Recargar',
			details: 'Detalles técnicos (inclúyelos al informar de un problema)',
			webglTitle: 'Este navegador todavía no puede ejecutar gráficos 3D (WebGL 2)',
			webglSteps: [
				'Activa “Usar aceleración por hardware” en los ajustes del navegador y reinícialo.',
				'Actualiza Chrome, Edge, Firefox o Safari (iOS 15 o posterior) a la última versión.',
				'Si sigue sin funcionar, prueba con otro navegador o dispositivo.',
			],
			networkTitle: 'No se pudieron descargar los datos del juego',
			networkSteps: ['Comprueba la conexión y pulsa Recargar.', 'Con poca cobertura móvil, prueba con Wi-Fi.'],
			memoryTitle: 'El dispositivo se quedó sin memoria al abrir el juego',
			memorySteps: ['Cierra otras pestañas y aplicaciones y pulsa Recargar.'],
			genericTitle: 'El juego tuvo un error al iniciarse',
			genericSteps: ['Pulsa Recargar. Si vuelve a ocurrir, envía tus comentarios con los detalles de abajo.'],
		},
	};

	function pickLanguage() {
		const wanted = (navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || 'vi']);
		for (const tag of wanted) {
			const code = String(tag).toLowerCase().split('-')[0];
			if (TEXT[code]) {
				return code;
			}
		}
		return 'vi';
	}
	const lang = pickLanguage();
	const t = TEXT[lang];
	document.documentElement.lang = lang;

	const css = document.createElement('style');
	css.textContent = [
		'#oops-progress-label,#oops-progress-hint{position:absolute;left:0;right:0;text-align:center;z-index:1;',
		'font-family:system-ui,"Segoe UI",Roboto,"Noto Sans",sans-serif;text-shadow:0 1px 2px #000c;padding:0 1.5rem}',
		'#oops-progress-label{bottom:calc(10% - 2.1em);color:#cfe7f2;font-size:15px;font-weight:500;line-height:1.4}',
		'#oops-progress-hint{bottom:calc(10% - 4.3em);color:#8fb3c6;font-size:13px;line-height:1.4}',
		'#status-notice.oops-friendly{background:#14243a;border:1px solid #f2c14e;color:#eef5fa;max-width:34rem;',
		'text-align:left;padding:1.25rem 1.5rem;font:15px/1.5 system-ui,"Segoe UI",Roboto,"Noto Sans",sans-serif}',
		'#status-notice.oops-friendly h2{margin:0 0 .6rem;font-size:1.15rem;color:#ffd36b}',
		'#status-notice.oops-friendly ol{margin:0 0 1rem;padding-left:1.3rem}',
		'#status-notice.oops-friendly li{margin:.25rem 0}',
		'#status-notice.oops-friendly button{background:#f2c14e;color:#13202f;border:0;border-radius:.6rem;',
		'padding:.6rem 1.4rem;font:600 15px system-ui,sans-serif;cursor:pointer}',
		'#status-notice.oops-friendly details{margin-top:1rem;color:#9fb6c6;font-size:12px}',
		'#status-notice.oops-friendly pre{white-space:pre-wrap;word-break:break-word;margin:.4rem 0 0}',
	].join('');
	document.head.appendChild(css);

	// ---------------------------------------------------------------- progress
	function mb(bytes) {
		return (bytes / 1048576).toLocaleString(lang === 'zh' ? 'zh-CN' : lang, { maximumFractionDigits: 1, minimumFractionDigits: 1 });
	}

	function progressLabel() {
		let label = document.getElementById('oops-progress-label');
		if (label) {
			return label;
		}
		const bar = document.getElementById('status-progress');
		if (!bar || !bar.parentNode) {
			return null;
		}
		label = document.createElement('div');
		label.id = 'oops-progress-label';
		label.setAttribute('role', 'status');
		label.textContent = t.loading;
		const hint = document.createElement('div');
		hint.id = 'oops-progress-hint';
		bar.parentNode.insertBefore(hint, bar.nextSibling);
		bar.parentNode.insertBefore(label, bar.nextSibling);
		setTimeout(function () {
			if (document.getElementById('oops-progress-label')) {
				hint.textContent = t.slow;
			}
		}, 8000);
		return label;
	}

	// Godot's shell writes bytes into <progress value max>; read it from there so the
	// engine start-up code stays untouched.
	const progressTimer = setInterval(function () {
		const bar = document.getElementById('status-progress');
		if (!bar || !bar.isConnected) {
			clearInterval(progressTimer);
			return;
		}
		if (bar.style.display !== 'block') {
			return;
		}
		const label = progressLabel();
		const current = Number(bar.getAttribute('value'));
		const total = Number(bar.getAttribute('max'));
		if (label && current > 0 && total > 0) {
			const pct = Math.min(100, Math.floor((current / total) * 100));
			label.textContent = t.progress.replace('{done}', mb(current)).replace('{total}', mb(total)).replace('{pct}', pct);
		}
	}, 200);

	// ---------------------------------------------------------------- errors
	function classify(message) {
		if (/WebGL/i.test(message)) {
			return 'webgl';
		}
		if (/memory|allocat|OOM/i.test(message)) {
			return 'memory';
		}
		if (/fetch|network|download|load|404|status|\.pck|\.wasm/i.test(message)) {
			return 'network';
		}
		return 'generic';
	}

	function renderFriendly(notice, original) {
		const kind = classify(original);
		const title = t[kind + 'Title'];
		const steps = t[kind + 'Steps'];
		while (notice.lastChild) {
			notice.removeChild(notice.lastChild);
		}
		notice.classList.add('oops-friendly');
		notice.setAttribute('role', 'alert');
		const h = document.createElement('h2');
		h.textContent = title;
		notice.appendChild(h);
		const list = document.createElement('ol');
		steps.forEach(function (step) {
			const li = document.createElement('li');
			li.textContent = step;
			list.appendChild(li);
		});
		notice.appendChild(list);
		const button = document.createElement('button');
		button.type = 'button';
		button.textContent = t.reload;
		button.addEventListener('click', function () { window.location.reload(); });
		notice.appendChild(button);
		const details = document.createElement('details');
		const summary = document.createElement('summary');
		summary.textContent = t.details;
		const pre = document.createElement('pre');
		pre.textContent = original.trim() + '\n' + navigator.userAgent;
		details.appendChild(summary);
		details.appendChild(pre);
		notice.appendChild(details);
		const label = document.getElementById('oops-progress-label');
		if (label) {
			label.remove();
		}
		const hint = document.getElementById('oops-progress-hint');
		if (hint) {
			hint.remove();
		}
	}

	function watchNotice() {
		const notice = document.getElementById('status-notice');
		if (!notice) {
			return false;
		}
		let rendering = false;
		const observer = new MutationObserver(function () {
			if (rendering || notice.classList.contains('oops-friendly')) {
				return;
			}
			const original = Array.prototype.map.call(notice.childNodes, function (node) {
				return node.nodeType === Node.TEXT_NODE ? node.textContent : '\n';
			}).join('').replace(/\n+/g, '\n');
			if (!original.trim()) {
				return;
			}
			rendering = true;
			try {
				renderFriendly(notice, original);
			} finally {
				rendering = false;
				observer.disconnect();
			}
		});
		observer.observe(notice, { childList: true, characterData: true, subtree: true });
		return true;
	}

	if (!watchNotice()) {
		document.addEventListener('DOMContentLoaded', watchNotice);
	}
}());
