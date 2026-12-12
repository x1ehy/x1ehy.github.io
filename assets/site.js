/* 全站交互：配色切换、滚动进度条、顶栏描边、滚动淡入、回到顶部、方向键翻板块。
   纯原生实现，没有依赖。去掉这个文件页面照常能看，只是少了这些动效。 */
(function () {
  var root = document.documentElement;
  var header = document.querySelector(".site-header");
  var bar = document.querySelector(".progress-bar");
  var toTop = document.querySelector(".to-top");
  var ticking = false;

  var reduce =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* The nighttime stage stays readable in either content palette. */
  var toggle = document.querySelector(".theme-toggle");
  function renderMode(mode) {
    root.dataset.theme = mode;
    toggle.title = mode === "light" ? "切换到深色" : "切换到浅色";
    toggle.setAttribute("aria-label", toggle.title);
  }

  if (toggle) {
    renderMode(root.dataset.theme || "dark");
    toggle.addEventListener("click", function () {
      var next = root.dataset.theme === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem("theme", next);
      } catch (e) {
        /* 隐私模式下写不进去就算了 */
      }
      renderMode(next);
    });
  }

  var menuButton = document.querySelector(".menu-toggle");
  var nav = document.querySelector(".site-nav");
  function menu(open) {
    nav.classList.toggle("open", open);
    menuButton.setAttribute("aria-expanded", open);
    menuButton.setAttribute("aria-label", open ? "关闭导航" : "打开导航");
  }
  if (menuButton && nav && header) {
    menuButton.addEventListener("click", function () { menu(!nav.classList.contains("open")); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("open")) {
        menu(false);
        menuButton.focus();
      }
    });
    document.addEventListener("click", function (e) {
      if (!menuButton.contains(e.target)) menu(false);
    });
    document.addEventListener("focusin", function (e) {
      if (!header.contains(e.target)) menu(false);
    });
  }

  /* ---- 滚动进度条、顶栏描边、回到顶部按钮 ---- */
  function update() {
    ticking = false;
    var top = root.scrollTop || window.pageYOffset || 0;
    var max = root.scrollHeight - root.clientHeight;
    var ratio = max > 0 ? top / max : 0;
    if (bar) {
      bar.style.width = (ratio * 100).toFixed(2) + "%";
    }
    if (header) {
      header.classList.toggle("is-scrolled", top > 8);
    }
    if (toTop) {
      toTop.classList.toggle("is-on", top > 600);
    }
  }

  function onScroll() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(update);
    }
  }

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  update();

  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    });
  }

  /* ---- 子站之间用左右方向键切换 ---- */
  var prevLink = document.querySelector('link[rel="prev"]');
  var nextLink = document.querySelector('link[rel="next"]');

  if ((prevLink || nextLink) && !document.body.classList.contains("acg")) {
    document.addEventListener("keydown", function (event) {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
        return;
      }
      var el = event.target;
      if (
        el &&
        (el.tagName === "INPUT" ||
          el.tagName === "TEXTAREA" ||
          el.tagName === "SELECT" ||
          el.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft" && prevLink) {
        window.location.href = prevLink.getAttribute("href");
      } else if (event.key === "ArrowRight" && nextLink) {
        window.location.href = nextLink.getAttribute("href");
      }
    });
  }

  /* ---- 杂谈：长文展开 / 收起 ---- */
  (function () {
    var bodies = Array.prototype.slice.call(
      document.querySelectorAll(".entry-body")
    );

    bodies.forEach(function (body) {
      var entry = body.closest(".entry");
      var btn = entry && entry.querySelector(".more");
      if (!btn) {
        return;
      }
      body.classList.add("is-clamped");
      /* 正文没超两行就不显示按钮，免得点了没反应 */
      if (body.scrollHeight <= body.clientHeight + 1) {
        body.classList.remove("is-clamped");
        btn.style.display = "none";
        return;
      }
      btn.setAttribute("aria-expanded", "false");
      btn.textContent = "展开";
      btn.addEventListener("click", function () {
        var clamped = body.classList.toggle("is-clamped");
        btn.textContent = clamped ? "展开" : "收起";
        btn.setAttribute("aria-expanded", clamped ? "false" : "true");
      });
    });
  })();

  /* ---- 摄影：点击放大，左右键翻图 ---- */
  (function () {
    var gallery = document.querySelector(".gallery");
    if (!gallery) {
      return;
    }
    var shots = Array.prototype.slice.call(gallery.querySelectorAll(".shot"));
    if (!shots.length) {
      return;
    }

    var box = document.createElement("div");
    box.className = "lightbox";
    box.setAttribute("role", "dialog");
    box.setAttribute("aria-modal", "true");
    box.setAttribute("aria-label", "照片预览");
    box.innerHTML =
      '<button class="lightbox-close" type="button" aria-label="关闭">×</button>' +
      '<div class="lightbox-stage"></div>' +
      '<div class="lightbox-caption"></div>' +
      '<div class="lightbox-nav">' +
      '<button type="button" data-dir="-1" aria-label="上一张">←</button>' +
      '<span class="lightbox-count"></span>' +
      '<button type="button" data-dir="1" aria-label="下一张">→</button>' +
      "</div>";
    document.body.appendChild(box);

    var stage = box.querySelector(".lightbox-stage");
    var caption = box.querySelector(".lightbox-caption");
    var count = box.querySelector(".lightbox-count");
    var index = 0;
    var returnFocus = null;

    /* 只有一张图就没必要翻页了 */
    if (shots.length < 2) {
      box.querySelector(".lightbox-nav").style.display = "none";
    }

    function show(i) {
      index = (i + shots.length) % shots.length;
      var shot = shots[index];
      var img = shot.querySelector("img");
      stage.textContent = "";
      if (img) {
        stage.style.backgroundImage = "";
        stage.style.backgroundColor = "";
        var clone = img.cloneNode(true);
        clone.loading = "eager";
        if (!clone.getAttribute("alt")) {
          clone.setAttribute("alt", "");
        }
        stage.appendChild(clone);
      } else {
        stage.style.backgroundImage = "none";
        stage.style.backgroundColor = "var(--card)";
      }
      var cap = shot.querySelector("figcaption");
      caption.textContent = cap ? cap.textContent.trim() : "";
      count.textContent = index + 1 + " / " + shots.length;
    }

    function open(i) {
      returnFocus = document.activeElement;
      show(i);
      box.classList.add("is-open");
      document.body.style.overflow = "hidden";
      box.querySelector(".lightbox-close").focus();
    }

    function close() {
      box.classList.remove("is-open");
      document.body.style.overflow = "";
      if (returnFocus) returnFocus.focus();
    }

    shots.forEach(function (shot, i) {
      shot.setAttribute("tabindex", "0");
      shot.setAttribute("role", "button");
      shot.addEventListener("click", function () {
        open(i);
      });
      shot.addEventListener("keydown", function (event) {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          open(i);
        }
      });
    });

    var shuffle = document.getElementById("random");
    if (shuffle) {
      shuffle.addEventListener("click", function () {
        open(Math.floor(Math.random() * shots.length));
      });
    }
    var start = null;
    stage.addEventListener("touchstart", function (event) {
      start = event.touches.length === 1 ? event.touches[0] : null;
    }, { passive: true });
    stage.addEventListener("touchend", function (event) {
      if (!start) return;
      var offset = event.changedTouches[0].clientX - start.clientX;
      var vertical = event.changedTouches[0].clientY - start.clientY;
      if (Math.abs(offset) > Math.max(45, Math.abs(vertical))) {
        show(index + (offset < 0 ? 1 : -1));
      }
      start = null;
    }, { passive: true });
    box.addEventListener("click", function (event) {
      if (event.target === box) {
        close();
      }
    });
    box.querySelector(".lightbox-close").addEventListener("click", close);
    Array.prototype.forEach.call(box.querySelectorAll("[data-dir]"), function (b) {
      b.addEventListener("click", function () {
        show(index + Number(b.getAttribute("data-dir")));
      });
    });

    /* 用捕获阶段，先把左右键截下来，免得同时触发「翻板块」 */
    document.addEventListener(
      "keydown",
      function (event) {
        if (!box.classList.contains("is-open")) {
          return;
        }
        if (event.key === "Tab") {
          var controls = Array.prototype.slice.call(box.querySelectorAll("button")).filter(function (button) { return button.getClientRects().length > 0; });
          var first = controls[0];
          var last = controls[controls.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            first.focus();
          } else {
            return;
          }
        } else if (event.key === "Escape") {
          close();
        } else if (event.key === "ArrowLeft") {
          show(index - 1);
        } else if (event.key === "ArrowRight") {
          show(index + 1);
        } else {
          return;
        }
        event.preventDefault();
        event.stopPropagation();
      },
      true
    );
  })();

  /* ---- 内容进入视口时淡入 ---- */
  var list = Array.prototype.slice.call(
    document.querySelectorAll("[data-reveal]")
  );

  function showAll() {
    list.forEach(function (el) {
      el.classList.add("is-visible");
    });
  }

  if (!("IntersectionObserver" in window)) {
    showAll();
    return;
  }

  var io = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          io.unobserve(entry.target);
        }
      });
    },
    { rootMargin: "0px 0px -10% 0px", threshold: 0.08 }
  );

  list.forEach(function (el) {
    io.observe(el);
  });
})();
