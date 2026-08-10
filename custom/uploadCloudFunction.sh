#!/bin/bash
for dir in cloudfunctions/*/; do
    if [ -d "$dir" ]; then
        func=$(basename "$dir")
        echo "部署: $func"
        tcb fn deploy "$func" --force -e cloud1-d7gd75mqs954fdf5b
    fi
done
echo "全部部署完成！"