# Нагрузочное тестирование Advantage Online Shopping

Практическая работа по локальному стенду AOS. В репозитории находятся методика, сценарии k6, датапул, конфигурация Docker Compose и результаты испытаний.

- [Методика](docs/methodology.md)
- [Отчёт](docs/report.md)
- [Измерения](results/)

## Развёртывание

Нужны Git, Docker с Compose 2.24.4 или новее, k6 2.0, curl и Python 3. Официальные образы рассчитаны на Linux amd64. На Apple Silicon Docker Desktop должен поддерживать запуск amd64-контейнеров.

```bash
./deploy/aos.sh pull
./deploy/aos.sh up -d
./deploy/aos.sh ps
```

Скрипт загружает указанный коммит официального репозитория AOS в игнорируемую папку `.local/`. Главная страница доступна на [127.0.0.1:8080](http://127.0.0.1:8080/). REST API учётных записей доступен на порту 8081. Начинайте тест после инициализации PostgreSQL и запуска приложений Tomcat.

```bash
curl -fsS http://127.0.0.1:8080/catalog/api/v1/categories
curl -fsS http://127.0.0.1:8081/accountservice/accountrest/api/v1/health-check
```

Остановить контейнеры с сохранением данных можно командой `./deploy/aos.sh down`.

## Запуск тестов

```bash
./scenarios/run.sh smoke
./scenarios/run.sh capacity 10
./scenarios/capacity.sh
./scenarios/run.sh soak 10
```

Число после типа теста задаёт суммарный темп в операциях в секунду. Длительность отдельной ступени по умолчанию составляет две минуты, длительность теста стабильности — 90 минут. Если нужно изменить длительность ступени, задайте `PLATEAU_DURATION`, например `PLATEAU_DURATION=5m ./scenarios/run.sh capacity 10`.

Каждый запуск создаёт отдельный каталог в `.local/results/` и возвращает код завершения k6. Сырые метрики k6 находятся в `metrics.csv`, сводка — в `summary.json`, показатели контейнеров — в `resources.csv` для нагрузочных сценариев. Успешность операций проверяется по содержимому ответов и тестовым порогам. Тестовые аккаунты создаются с синтетическими данными и остаются в локальной БД.

## Документация AOS

- [Страница версии AOS](https://www.advantageonlineshopping.com/#/version)
- [Руководство AOS](https://aos-on-prem-downloads.s3.amazonaws.com/doc/AOS_UserGuide.pdf)
- [Swagger каталога](https://www.advantageonlineshopping.com/api/docs/dist/catalog.html)
- [Swagger службы учётных записей](https://www.advantageonlineshopping.com/api/docs/dist/accountservice.html)
- [Официальная конфигурация Docker](https://github.com/aosapp/account-service/tree/2f87b4e177df62d80e57a9d0ff288c0b2836a2fb/Nimbus_aos/aos_all_in_one)
