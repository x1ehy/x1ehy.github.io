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

  if (prevLink || nextLink) {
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

  /* ---- ACG：点进度条改进度，存在浏览器里 ---- */
  (function () {
    var bars = Array.prototype.slice.call(document.querySelectorAll(".bar"));
    if (!bars.length) {
      return;
    }

    var KEY = "progress::" + window.location.pathname.replace(/\/$/, "/index.html");

    function readAll() {
      try {
        return JSON.parse(window.localStorage.getItem(KEY)) || {};
      } catch (e) {
        return {};
      }
    }

    function writeAll(map) {
      try {
        window.localStorage.setItem(KEY, JSON.stringify(map));
      } catch (e) {
        /* 写不进去就只在本次会话里生效 */
      }
    }

    var saved = readAll();

    function keyFor(bar) {
      var entry = bar.closest(".entry");
      var title = entry && entry.querySelector(".entry-title");
      return title ? title.textContent.trim() : "item";
    }

    function render(bar, value) {
      value = Math.max(0, Math.min(100, Math.round(value)));
      bar.setAttribute("aria-valuenow", value);
      bar.setAttribute("aria-valuetext", value + "%");
      var fill = bar.querySelector(".bar-fill");
      if (fill) {
        fill.style.width = value + "%";
      }
      var entry = bar.closest(".entry");
      if (!entry) {
        return;
      }
      entry.classList.toggle("is-done", value >= 100);

      /* 封面墙那种卡片用进度环显示，就不再加一行文字了 */
      var ring = entry.querySelector(".ring");
      if (ring) {
        ring.style.setProperty("--value", value);
        var num = ring.querySelector("b");
        if (num) {
          num.textContent = value + "%";
        }
        return;
      }

      var label = entry.querySelector(".bar-value");
      if (!label) {
        label = document.createElement("span");
        label.className = "bar-value";
        var meta = entry.querySelector(".entry-meta");
        if (meta) {
          meta.appendChild(label);
        } else {
          entry.appendChild(label);
        }
      }
      label.textContent = value + "%";
    }

    bars.forEach(function (bar) {
      var fill = bar.querySelector(".bar-fill");
      var initial = fill ? parseFloat(fill.style.width) || 0 : 0;
      var key = keyFor(bar);
      var start = saved[key] != null ? saved[key] : initial;

      bar.setAttribute("role", "slider");
      bar.setAttribute("tabindex", "0");
      bar.setAttribute("aria-label", key + "进度");
      bar.addEventListener("keydown", function (event) {
        var previous = Number(bar.getAttribute("aria-valuenow"));
        var values = { ArrowLeft: previous - 5, ArrowRight: previous + 5, ArrowUp: previous + 5,
          ArrowDown: previous - 5, Home: 0, End: 100 };
        if (!Object.hasOwn(values, event.key)) return;
        event.preventDefault();
        var map = readAll();
        map[key] = Math.max(0, Math.min(100, values[event.key]));
        writeAll(map);
        render(bar, map[key]);
      });
      render(bar, start);

      bar.addEventListener("click", function (event) {
        var rect = bar.getBoundingClientRect();
        var ratio = rect.width > 0 ? (event.clientX - rect.left) / rect.width : 0;
        var value = Math.max(0, Math.min(100, ratio * 100));
        if (value < 5) {
          value = 0;
        }
        if (value > 95) {
          value = 100;
        }
        var map = readAll();
        map[key] = Math.round(value);
        writeAll(map);
        render(bar, value);
      });
    });
  })();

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

  /* ---- ACG：从夯到拉梯队图（拖动 / 方向键） ---- */
  (function () {
    var board = document.querySelector("[data-tier-board]");
    if (!board) {
      return;
    }

    var groups = Array.prototype.slice.call(
      board.querySelectorAll("[data-tier-drop]")
    );
    var items = Array.prototype.slice.call(
      board.querySelectorAll(".tier-item")
    );
    if (!groups.length || !items.length) {
      return;
    }

    var KEY = "tier::" + window.location.pathname.replace(/\/$/, "/index.html");
    var THRESHOLD = 6;
    var drag = null;

    function keyOf(item) {
      return item.getAttribute("data-key") || "";
    }

    function groupOf(item) {
      for (var i = 0; i < groups.length; i += 1) {
        if (groups[i].contains(item)) {
          return groups[i];
        }
      }
      return null;
    }

    function byKey(key) {
      for (var i = 0; i < items.length; i += 1) {
        if (keyOf(items[i]) === key) {
          return items[i];
        }
      }
      return null;
    }

    function itemsIn(group) {
      return Array.prototype.filter.call(group.children, function (el) {
        return el.classList.contains("tier-item");
      });
    }

    /* 存的是每个格子里条目的先后顺序 */
    function readAll() {
      try {
        return JSON.parse(window.localStorage.getItem(KEY)) || null;
      } catch (e) {
        return null;
      }
    }

    function writeAll() {
      try {
        window.localStorage.setItem(
          KEY,
          JSON.stringify(
            groups.map(function (group) {
              return itemsIn(group).map(keyOf);
            })
          )
        );
      } catch (e) {
        /* 存不上就只在本次会话里生效 */
      }
    }

    function countUp() {
      groups.forEach(function (group) {
        var tier = group.closest(".tier");
        var badge = tier && tier.querySelector(".tier-count");
        if (badge) {
          badge.textContent = itemsIn(group).length;
        }
      });
    }

    /* 把 item 放到 group 里离 (x, y) 最近的位置 */
    function place(item, group, x, y) {
      var ref = null;
      var after = false;
      var best = Infinity;
      itemsIn(group).forEach(function (el) {
        if (el === item) {
          return;
        }
        var rect = el.getBoundingClientRect();
        var cx = rect.left + rect.width / 2;
        var dx = x - cx;
        var dy = y - (rect.top + rect.height / 2);
        var d = dx * dx + dy * dy;
        if (d < best) {
          best = d;
          ref = el;
          after = x > cx;
        }
      });
      if (!ref) {
        group.appendChild(item);
      } else {
        group.insertBefore(item, after ? ref.nextSibling : ref);
      }
    }

    function groupAt(x, y) {
      var el = document.elementFromPoint(x, y);
      while (el && el !== document.body) {
        if (el.hasAttribute && el.hasAttribute("data-tier-drop")) {
          return el;
        }
        if (
          el.classList &&
          (el.classList.contains("tier") || el.classList.contains("tier-pool"))
        ) {
          var inside = el.querySelector("[data-tier-drop]");
          if (inside) {
            return inside;
          }
        }
        el = el.parentElement;
      }
      return null;
    }

    items.forEach(function (item, i) {
      var name = item.querySelector(".tier-name");
      item.setAttribute(
        "data-key",
        (name ? name.textContent.trim() : "") || "item-" + i
      );
      item.setAttribute("tabindex", "0");
      Array.prototype.forEach.call(item.querySelectorAll("img"), function (img) {
        img.setAttribute("draggable", "false");
      });
    });

    var initial = items.map(function (item) {
      return { item: item, group: groupOf(item) };
    });

    (function restore() {
      var map = readAll();
      if (!map) {
        return;
      }
      map.forEach(function (keys, i) {
        if (!groups[i] || !keys) {
          return;
        }
        keys.forEach(function (key) {
          var item = byKey(key);
          if (item) {
            groups[i].appendChild(item);
          }
        });
      });
    })();

    countUp();

    function clearOver() {
      groups.forEach(function (group) {
        group.classList.remove("is-over");
      });
    }

    function startDrag(event) {
      if (drag || (event.button != null && event.button !== 0)) {
        return;
      }
      var item = event.currentTarget;
      var rect = item.getBoundingClientRect();
      drag = {
        item: item,
        id: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        offsetX: event.clientX - rect.left,
        offsetY: event.clientY - rect.top,
        width: rect.width,
        live: false,
        ghost: null,
        over: null
      };
      document.addEventListener("pointermove", moveDrag);
      document.addEventListener("pointerup", endDrag);
      document.addEventListener("pointercancel", endDrag);
    }

    function moveDrag(event) {
      if (!drag || event.pointerId !== drag.id) {
        return;
      }
      var dx = event.clientX - drag.startX;
      var dy = event.clientY - drag.startY;
      if (!drag.live) {
        if (dx * dx + dy * dy < THRESHOLD * THRESHOLD) {
          return;
        }
        drag.live = true;
        drag.item.classList.add("is-dragging");
        document.body.style.userSelect = "none";
        var ghost = document.createElement("div");
        ghost.className = "tier-item tier-ghost";
        ghost.innerHTML = drag.item.innerHTML;
        ghost.style.width = drag.width + "px";
        document.body.appendChild(ghost);
        drag.ghost = ghost;
      }
      drag.ghost.style.left = event.clientX - drag.offsetX + "px";
      drag.ghost.style.top = event.clientY - drag.offsetY + "px";

      var target = groupAt(event.clientX, event.clientY);
      if (!target) {
        return;
      }
      place(drag.item, target, event.clientX, event.clientY);
      if (drag.over !== target) {
        clearOver();
        target.classList.add("is-over");
        drag.over = target;
        countUp();
      }
    }

    function endDrag(event) {
      if (!drag || (event && event.pointerId !== drag.id)) {
        return;
      }
      var live = drag.live;
      if (drag.ghost) {
        drag.ghost.remove();
      }
      drag.item.classList.remove("is-dragging");
      document.body.style.userSelect = "";
      clearOver();
      drag = null;
      document.removeEventListener("pointermove", moveDrag);
      document.removeEventListener("pointerup", endDrag);
      document.removeEventListener("pointercancel", endDrag);
      if (live) {
        writeAll();
      }
      countUp();
    }

    items.forEach(function (item) {
      item.addEventListener("pointerdown", startDrag);
      item.addEventListener("keydown", function (event) {
        var within = 0;
        var across = 0;
        if (event.key === "ArrowLeft") {
          within = -1;
        } else if (event.key === "ArrowRight") {
          within = 1;
        } else if (event.key === "ArrowUp") {
          across = -1;
        } else if (event.key === "ArrowDown") {
          across = 1;
        } else {
          return;
        }
        event.preventDefault();
        var group = groupOf(item);
        if (!group) {
          return;
        }
        if (!across) {
          var row = itemsIn(group);
          var to = row.indexOf(item) + within;
          if (to < 0 || to >= row.length) {
            return;
          }
          group.insertBefore(item, within < 0 ? row[to] : row[to].nextSibling);
        } else {
          var next = groups[groups.indexOf(group) + across];
          if (!next) {
            return;
          }
          var here = itemsIn(group).indexOf(item);
          var there = itemsIn(next).filter(function (el) {
            return el !== item;
          });
          if (here >= there.length) {
            next.appendChild(item);
          } else {
            next.insertBefore(item, there[here]);
          }
        }
        writeAll();
        countUp();
        item.focus();
      });
    });

    var reset = board.querySelector("[data-tier-reset]");
    if (reset) {
      reset.addEventListener("click", function () {
        initial.forEach(function (entry) {
          if (entry.group) {
            entry.group.appendChild(entry.item);
          }
        });
        try {
          window.localStorage.removeItem(KEY);
        } catch (e) {
          /* 清不掉也无所谓，位置已经回到原样 */
        }
        countUp();
      });
    }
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
