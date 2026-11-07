from app.services.ai.task import AITaskService


async def task_creator():
    await AITaskService.create_tasks()


if __name__ == "__main__":
    import asyncio

    asyncio.run(task_creator())
