/* Small Vue components used by the theme, replacing the full Ant Design Vue bundle. */
(function () {
    var iconPaths = {
        appstore: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
        book: 'M4 3h13a3 3 0 0 1 3 3v14H7a3 3 0 0 1-3-3V3zm3 2a1 1 0 0 0-1 1v11a3 3 0 0 1 1-.2h11V6a1 1 0 0 0-1-1H7zm2 3h7v2H9zm0 4h7v2H9z',
        calendar: 'M5 3h2v2h10V3h2v2h2v16H3V5h2V3zm14 6H5v10h14V9zM7 11h3v3H7z',
        'caret-left': 'm15.5 4-8 8 8 8 1.4-1.4L10.3 12l6.6-6.6z',
        'caret-right': 'm8.5 4 8 8-8 8-1.4-1.4 6.6-6.6-6.6-6.6z',
        flag: 'M5 3h2v2h12l-2 4 2 4H7v8H5V3z',
        folder: 'M3 5h7l2 2h9v12H3V5z',
        heart: 'M12 21s-8-4.8-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 6.2-8 11-8 11z',
        home: 'm3 11 9-8 9 8v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1v-9z',
        idcard: 'M3 5h18v14H3V5zm2 2v10h14V7H5zm2 2a2 2 0 1 0 4 0 2 2 0 0 0-4 0zm-1 6c.3-1.5 1.5-2.3 3-2.3s2.7.8 3 2.3H6zm8-5h4v2h-4zm0 4h4v2h-4z',
        tag: 'm3 4 10-.5L21 11l-9 9-8-8-1-8zm5 3a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z',
        tags: 'm3 4 9-.5 7 7-8 8-7-7L3 4zm12 0 3-.2 5 5-8 8-1-1 7-7-6-5zM7 7a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3z'
    };

    Vue.component('a-icon', {
        props: ['type', 'theme'],
        render: function (h) {
            var path = iconPaths[this.type] || iconPaths.appstore;
            return h('span', {
                class: ['anticon', 'anticon-' + (this.type || 'appstore')],
                attrs: { 'aria-hidden': 'true' }
            }, [h('svg', {
                attrs: { viewBox: '0 0 24 24', width: '1em', height: '1em', fill: 'currentColor' }
            }, [h('path', { attrs: { d: path } })])]);
        }
    });

    Vue.component('a-card', {
        inheritAttrs: false,
        props: { hoverable: Boolean },
        render: function (h) {
            var vnode = this.$vnode.data || {};
            var classes = ['ant-card', 'ant-card-bordered'];
            if (this.hoverable) classes.push('ant-card-hoverable');
            return h('div', {
                class: [classes, vnode.class],
                style: vnode.style,
                attrs: this.$attrs
            }, [h('div', { class: 'ant-card-body' }, this.$slots.default)]);
        }
    });

    Vue.component('a-affix', {
        inheritAttrs: false,
        props: { offsetTop: { type: [Number, String], default: 0 } },
        render: function (h) {
            var vnode = this.$vnode.data || {};
            return h('div', {
                class: ['ant-affix', vnode.class],
                style: [vnode.style, { position: 'sticky', top: this.offsetTop + 'px' }],
                attrs: this.$attrs
            }, this.$slots.default);
        }
    });

    Vue.component('a-timeline', {
        render: function (h) {
            return h('div', { class: ['ant-timeline', (this.$vnode.data || {}).class] }, this.$slots.default);
        }
    });

    Vue.component('a-timeline-item', {
        render: function (h) {
            var attrs = Object.assign({}, this.$attrs);
            delete attrs.timestamp;
            var headStyle = attrs.color ? { borderColor: attrs.color, color: attrs.color } : {};
            return h('div', { class: 'ant-timeline-item', attrs: attrs }, [
                h('div', { class: 'ant-timeline-item-tail' }),
                h('div', { class: 'ant-timeline-item-head', style: headStyle }),
                h('div', { class: 'ant-timeline-item-content' }, this.$slots.default)
            ]);
        }
    });
})();
