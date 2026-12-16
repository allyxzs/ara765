.PHONY: build test demo grafico serve assets check clean

build:
	./bin/ara765 --version

test:
	node --test tests/*.test.ts

demo:
	./bin/ara765 demo

grafico:
	./bin/ara765 grafico > assets/grafico.svg

serve:
	./bin/ara765 serve

assets:
	python3 tools/make_assets.py

check: test
	./bin/ara765 grafico > /tmp/ara765-grafico-check.svg
	diff assets/grafico.svg /tmp/ara765-grafico-check.svg
	./bin/ara765 demo > /dev/null
	./bin/ara765 validar exemplo/runbook.json > /dev/null
	./bin/ara765 executar exemplo/runbook.json > /dev/null

clean:
	rm -rf node_modules dist
