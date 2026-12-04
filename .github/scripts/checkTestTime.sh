#!/usr/bin/env bash
# Fails when the test steps take far longer than on master's last runs. On master, it also records this run's times
set -euo pipefail

history=$1
steps=(integration unit typecheck client)
seconds=("${INTEGRATION:?}" "${UNIT:?}" "${TYPECHECK:?}" "${CLIENT:?}")
max_increase_percent=40
min_recorded_runs=3
max_recorded_runs=5

median() {
  sort -n | awk '{ values[NR] = $1 } END { print ((NR % 2) ? values[(NR + 1) / 2] : int((values[NR / 2] + values[NR / 2 + 1]) / 2)) }'
}

touch "$history"
recorded_runs=$(($(wc -l < "$history")))
total=0
for step_seconds in "${seconds[@]}"; do
  total=$((total + step_seconds))
done

printf '%-12s %8s %14s\n' step seconds 'master median'
for i in "${!steps[@]}"; do
  step_median=-
  ((recorded_runs)) && step_median=$(cut -d ' ' -f $((i + 1)) "$history" | median)
  printf '%-12s %8s %14s\n' "${steps[$i]}" "${seconds[$i]}" "$step_median"
done
total_median=-
((recorded_runs)) && total_median=$(awk '{ print $1 + $2 + $3 + $4 }' "$history" | median)
printf '%-12s %8s %14s\n' total "$total" "$total_median"

if [[ ${RECORD:-} == true ]]; then
  { cat "$history"; echo "${seconds[*]}"; } | tail -n "$max_recorded_runs" > "$history.next"
  mv "$history.next" "$history"
fi

if ((recorded_runs < min_recorded_runs)); then
  echo "::notice::Master has recorded the test times of $recorded_runs runs and the check needs $min_recorded_runs, so it passes"
  exit 0
fi

if ((total * 100 > total_median * (100 + max_increase_percent))); then
  increase_percent=$((total * 100 / total_median - 100))
  echo "::error::The tests took ${total}s, ${increase_percent}% longer than the ${total_median}s median of master's last $recorded_runs runs. More than ${max_increase_percent}% longer is unacceptable: the table shows which step grew"
  exit 1
fi
